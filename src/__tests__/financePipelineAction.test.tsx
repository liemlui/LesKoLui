import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildStudentPipeline, type StudentPipelineRow } from "../lib/financePipeline";
import type { Session, Student } from "../db/types";
import FinancePipelineBoard from "../screens/payments/FinancePipelineBoard";
import {
  TAHAP_META, URUTAN_TAHAP, URUTAN_PRIORITAS_RINGKAS, aksiPapan, pilihPrioritasRingkas, tahapPapan,
} from "../screens/payments/pipelineAction";

function makeStudent(id: string, overrides: Partial<Student> = {}): Student {
  return {
    id,
    name: `Nama ${id}`,
    level: "IBDP",
    subjects: [],
    parentContact: { phone: "0812" },
    hourlyRate: 100_000,
    billingPolicy: "monthly",
    active: true,
    enrolledAt: "2026-01-01",
    ...overrides,
  };
}

function makeSession(studentId: string): Session {
  return {
    id: `ses-${studentId}`,
    studentId,
    date: "2026-06-10",
    durationHours: 1,
    subjects: ["Math"],
    shortNote: "",
    status: "DONE",
    rateSnapshot: 100_000,
    cost: 100_000,
    createdAt: "2026-06-10",
    updatedAt: "2026-06-10",
  };
}

function makeRow(overrides: Partial<StudentPipelineRow> = {}): StudentPipelineRow {
  return {
    student: makeStudent("s1"),
    sessionCount: 1,
    potential: 100_000,
    reportDisplayStatus: null,
    draftReportCount: 0,
    hasConfirmedReport: false,
    invoiceStatus: "none",
    unpaidCount: 0,
    unpaidAmount: 0,
    paidAmount: 0,
    nextAction: "create-report",
    ...overrides,
  };
}

const MONTH = "2026-06";

describe("pemetaan papan pipeline untuk murid paket", () => {
  it("murid paket tanpa laporan final masuk tahap antrean paket, bukan Perlu laporan", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("paket&1", { billingPolicy: "session_count" })],
      sessions: [makeSession("paket&1")],
      reports: [],
      payments: [],
      month: MONTH,
    });
    const row = rows[0];
    // Lib tidak diubah: nextAction dari lib tetap create-report.
    expect(row.nextAction).toBe("create-report");

    expect(tahapPapan(row)).toBe("antrean-paket");
    expect(TAHAP_META[tahapPapan(row)].label).toBe("Antrean paket");
    expect(TAHAP_META[tahapPapan(row)].label).not.toBe("Perlu laporan");
    expect(aksiPapan(row)).toEqual({
      label: "Buka antrean paket",
      href: "/payments?tab=tagihan&studentId=paket%261",
    });
    expect(aksiPapan(row)?.href).not.toContain("/report");
    expect(TAHAP_META[tahapPapan(row)].singkat).not.toBe("Laporan");
  });

  it("murid bulanan dan manual dengan sesi tanpa laporan tetap diarahkan ke laporan", () => {
    for (const policy of ["monthly", "manual"] as const) {
      const rows = buildStudentPipeline({
        students: [makeStudent(`m-${policy}`, { billingPolicy: policy })],
        sessions: [makeSession(`m-${policy}`)],
        reports: [],
        payments: [],
        month: MONTH,
      });
      const row = rows[0];
      expect(row.nextAction).toBe("create-report");
      expect(tahapPapan(row)).toBe("laporan");
      expect(aksiPapan(row)).toEqual({
        label: "Buat laporan",
        href: `/report?studentId=m-${policy}`,
      });
    }
  });

  it("aksi lain untuk murid paket maupun bulanan tidak berubah", () => {
    const cases: Array<[StudentPipelineRow["nextAction"], string, string]> = [
      ["confirm-report", "Periksa & finalkan laporan", "/report?studentId=s1"],
      ["create-invoice", "Terbitkan invoice", "/payments?tab=tagihan&studentId=s1"],
      ["send-wa", "Kirim pengingat WA", "/payments?tab=tagihan&studentId=s1"],
      ["mark-paid", "Tandai lunas", "/payments?tab=tagihan&studentId=s1"],
      ["share-report", "Bagikan laporan", "/report?studentId=s1"],
    ];
    for (const policy of ["monthly", "manual", "session_count"] as const) {
      for (const [nextAction, label, href] of cases) {
        const row = makeRow({ student: makeStudent("s1", { billingPolicy: policy }), nextAction });
        expect(aksiPapan(row)).toEqual({ label, href });
      }
    }
    expect(aksiPapan(makeRow({ nextAction: null }))).toBeNull();
  });

  it("tahap antrean paket punya urutan tampil sendiri sebelum laporan", () => {
    expect(URUTAN_TAHAP).toContain("antrean-paket");
    expect(URUTAN_TAHAP.indexOf("antrean-paket")).toBeLessThan(URUTAN_TAHAP.indexOf("laporan"));
    expect(URUTAN_TAHAP).toContain("siap-ditagih");
  });
});

describe("urutan prioritas mode ringkas", () => {
  it("mengunci urutan aksi yang mungkin dihasilkan pipeline", () => {
    expect(URUTAN_PRIORITAS_RINGKAS).toEqual([
      "send-wa", "create-invoice", "confirm-report", "create-report", "share-report",
    ]);
  });

  it("memilih tiga prioritas teratas sesuai urutan tanpa aksi mati mark-paid", () => {
    const rows = [
      makeRow({ student: makeStudent("share"), nextAction: "share-report" }),
      makeRow({ student: makeStudent("report"), nextAction: "create-report" }),
      makeRow({ student: makeStudent("confirm"), nextAction: "confirm-report" }),
      makeRow({ student: makeStudent("invoice"), nextAction: "create-invoice" }),
      makeRow({ student: makeStudent("wa"), nextAction: "send-wa" }),
      makeRow({ student: makeStudent("selesai"), nextAction: null }),
    ];
    expect(pilihPrioritasRingkas(rows).map((row) => row.student.id))
      .toEqual(["wa", "invoice", "confirm"]);

    const sisa = [
      makeRow({ student: makeStudent("share"), nextAction: "share-report" }),
      makeRow({ student: makeStudent("report"), nextAction: "create-report" }),
    ];
    expect(pilihPrioritasRingkas(sisa).map((row) => row.student.id))
      .toEqual(["report", "share"]);
  });
});

describe("markup papan pipeline", () => {
  it("baris paket menampilkan 'Buka antrean paket' dan 'Antrean paket', tanpa ajakan membuat laporan", () => {
    const row = makeRow({
      student: makeStudent("p1", { name: "Murid Paket", billingPolicy: "session_count" }),
      sessionCount: 3,
      potential: 0,
      nextAction: "create-report",
    });
    const html = renderToStaticMarkup(
      <FinancePipelineBoard rows={[row]} month={MONTH} navigate={() => undefined} />,
    );
    expect(html).toContain("Buka antrean paket");
    expect(html).toContain("Antrean paket");
    expect(html).not.toContain("Buat laporan");
    expect(html).not.toContain("Perlu laporan");
  });

  it("baris bulanan tetap menampilkan 'Buat laporan' dan 'Perlu laporan'", () => {
    const row = makeRow({
      student: makeStudent("m1", { name: "Murid Bulanan", billingPolicy: "monthly" }),
      sessionCount: 3,
      potential: 0,
      nextAction: "create-report",
    });
    const html = renderToStaticMarkup(
      <FinancePipelineBoard rows={[row]} month={MONTH} navigate={() => undefined} />,
    );
    expect(html).toContain("Buat laporan");
    expect(html).toContain("Perlu laporan");
    expect(html).not.toContain("Buka antrean paket");
  });
});
