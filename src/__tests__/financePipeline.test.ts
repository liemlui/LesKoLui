import { describe, expect, it } from "vitest";
import { buildStudentPipeline, sortPipelineRows } from "../lib/financePipeline";
import type { MonthlyReport, Payment, Session, Student } from "../db/types";

function makeStudent(id: string, overrides: Partial<Student> = {}): Student {
  return {
    id,
    name: id,
    level: "IBDP",
    subjects: [],
    parentContact: { phone: "08123456" },
    hourlyRate: 200_000,
    active: true,
    enrolledAt: "2026-01-01",
    ...overrides,
  };
}

function makeSession(studentId: string, date: string, cost = 100_000): Session {
  return {
    id: `${studentId}-${date}`,
    studentId,
    date,
    durationHours: 1,
    subjects: ["Math"],
    shortNote: "",
    status: "DONE",
    rateSnapshot: 100_000,
    cost,
    createdAt: date,
    updatedAt: date,
  };
}

function makeReport(studentId: string, overrides: Partial<MonthlyReport> = {}): MonthlyReport {
  const month = overrides.month ?? "2026-06";
  return {
    id: `r-${studentId}-${month}`,
    studentId,
    month,
    periodStart: `${month}-01`,
    periodEnd: `${month}-30`,
    status: "confirmed",
    billingMode: "monthly",
    templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "",
    sessionIds: [],
    totalHours: 0,
    totalCost: 0,
    createdAt: `${month}-30`,
    ...overrides,
  };
}

function makePayment(studentId: string, overrides: Partial<Payment> = {}): Payment {
  const month = overrides.month ?? "2026-06";
  return {
    id: `p-${studentId}-${month}-${overrides.reportId ?? "x"}`,
    studentId,
    month,
    totalCost: 100_000,
    status: "UNPAID",
    source: "auto",
    ...overrides,
  };
}

const MONTH = "2026-06";

describe("buildStudentPipeline", () => {
  it("menghasilkan baris untuk murid aktif walaupun belum ada aktivitas", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("a")], sessions: [], reports: [], payments: [], month: MONTH,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].nextAction).toBeNull();
    expect(rows[0].sessionCount).toBe(0);
    expect(rows[0].invoiceStatus).toBe("none");
  });

  it("mengarahkan buat laporan bila ada sesi billable tanpa laporan", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [],
      payments: [],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBe("create-report");
    expect(rows[0].sessionCount).toBe(1);
    expect(rows[0].potential).toBe(100_000);
  });

  it("mengarahkan sahkan laporan bila ada draft", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [makeReport("a", { status: "draft", totalCost: 100_000 })],
      payments: [],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBe("confirm-report");
    expect(rows[0].reportDisplayStatus).toBe("draft");
  });

  it("mengarahkan buat tagihan untuk laporan final tanpa invoice", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [makeReport("a", { totalCost: 100_000 })],
      payments: [],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBe("create-invoice");
  });

  it("mengarahkan kirim WA saat tagihan belum dibayar", () => {
    const rep = makeReport("a", { totalCost: 100_000 });
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [rep],
      payments: [makePayment("a", { reportId: rep.id, totalCost: 100_000 })],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBe("send-wa");
    expect(rows[0].invoiceStatus).toBe("unpaid");
  });

  it("mengarahkan bagikan laporan saat lunas tapi laporan final belum dibagikan", () => {
    const rep = makeReport("a", { totalCost: 100_000 });
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [rep],
      payments: [makePayment("a", {
        reportId: rep.id, totalCost: 100_000, status: "PAID", paidAt: "2026-06-20",
      })],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBe("share-report");
  });

  it("menandai sinkron saat laporan sudah dibagikan dan lunas", () => {
    const rep = makeReport("a", {
      totalCost: 100_000,
      pdfGeneratedAt: "2026-06-21T00:00:00.000Z",
    });
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [rep],
      payments: [makePayment("a", {
        reportId: rep.id, totalCost: 100_000, status: "PAID", paidAt: "2026-06-20",
      })],
      month: MONTH,
    });
    expect(rows[0].nextAction).toBeNull();
  });

  it("murid nonaktif dengan piutang tetap muncul; tanpa aktivitas tidak", () => {
    const rows = buildStudentPipeline({
      students: [
        makeStudent("inactive-with-debt", { active: false }),
        makeStudent("inactive-idle", { active: false }),
      ],
      sessions: [],
      reports: [],
      payments: [makePayment("inactive-with-debt", { totalCost: 150_000 })],
      month: MONTH,
    });
    const names = rows.map((r) => r.student.id);
    expect(names).toContain("inactive-with-debt");
    expect(names).not.toContain("inactive-idle");
    const row = rows.find((r) => r.student.id === "inactive-with-debt");
    expect(row?.nextAction).toBe("send-wa");
  });

  it("laporan paket tanpa invoice tidak diminta create-invoice (langsung dibagikan)", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("a")],
      sessions: [makeSession("a", "2026-06-10")],
      reports: [makeReport("a", { billingMode: "session_count", totalCost: 300_000 })],
      payments: [],
      month: MONTH,
    });
    expect(rows[0].nextAction).not.toBe("create-invoice");
    expect(rows[0].nextAction).toBe("share-report");
  });
});

describe("buildStudentPipeline — paket lintas bulan (F7-A, keputusan pemilik 2026-12-28)", () => {
  const jan = makeSession("p", "2026-01-20", 100_000);
  const feb = makeSession("p", "2026-02-10", 100_000);
  const janReport = makeReport("p", {
    id: "r-p-paket-jan",
    month: "2026-01",
    periodStart: "2026-01-01",
    periodEnd: "2026-02-28",
    status: "confirmed",
    billingMode: "session_count",
    sessionIds: [jan.id, feb.id],
    totalHours: 2,
    totalCost: 200_000,
    createdAt: "2026-02-15",
  });

  it("papan Februari mengenali laporan & invoice Januari untuk paket Jan–Feb yang sudah tertagih", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("p", { billingPolicy: "session_count" })],
      sessions: [feb],
      reports: [janReport],
      payments: [makePayment("p", {
        id: "pay-jan",
        month: "2026-01",
        reportId: janReport.id,
        totalCost: 200_000,
        status: "PAID",
        paidAt: "2026-01-25",
      })],
      month: "2026-02",
    });
    const row = rows[0];
    // Laporan Januari dikenali lewat irisan sessionIds, invoice Januari lewat reportId.
    expect(row.report?.id).toBe(janReport.id);
    expect(row.hasConfirmedReport).toBe(true);
    expect(row.sessionCount).toBe(1);
    expect(row.nextAction).not.toBe("create-report");
    expect(row.nextAction).toBe("share-report");
    // Invoice Januari yang belum lunas memunculkan send-wa, bukan antrean paket.
    const unpaidRows = buildStudentPipeline({
      students: [makeStudent("p", { billingPolicy: "session_count" })],
      sessions: [feb],
      reports: [janReport],
      payments: [makePayment("p", {
        id: "pay-jan-unpaid",
        month: "2026-01",
        reportId: janReport.id,
        totalCost: 200_000,
        status: "UNPAID",
      })],
      month: "2026-02",
    });
    expect(unpaidRows[0].nextAction).toBe("send-wa");
    expect(unpaidRows[0].invoiceStatus).toBe("unpaid");
    expect(unpaidRows[0].unpaidAmount).toBe(200_000);
  });

  it("paket lintas bulan yang belum ditagih tetap di antrean paket (create-report)", () => {
    const rows = buildStudentPipeline({
      students: [makeStudent("p", { billingPolicy: "session_count" })],
      sessions: [feb],
      reports: [],
      payments: [],
      month: "2026-02",
    });
    expect(rows[0].sessionCount).toBe(1);
    expect(rows[0].nextAction).toBe("create-report");
  });

  it("laporan lintas bulan bulanan/manual tanpa invoice tetap create-invoice seperti biasa", () => {
    const febM = makeSession("m", "2026-02-10", 100_000);
    const monthlyReport = makeReport("m", {
      id: "r-m-jan",
      month: "2026-01",
      status: "confirmed",
      billingMode: "monthly",
      sessionIds: [makeSession("m", "2026-01-20", 100_000).id, febM.id],
      totalCost: 200_000,
    });
    const rows = buildStudentPipeline({
      students: [makeStudent("m", { billingPolicy: "monthly" })],
      sessions: [febM],
      reports: [monthlyReport],
      payments: [],
      month: "2026-02",
    });
    expect(rows[0].report?.id).toBe("r-m-jan");
    expect(rows[0].nextAction).toBe("create-invoice");
  });

  it("draft lintas bulan meminta confirm-report, dan laporan dibagikan tetap tanpa aksi", () => {
    const draftReport = makeReport("p", {
      id: "r-p-draft",
      month: "2026-01",
      status: "draft",
      billingMode: "session_count",
      sessionIds: [jan.id, feb.id],
      totalCost: 200_000,
    });
    const draftRows = buildStudentPipeline({
      students: [makeStudent("p", { billingPolicy: "session_count" })],
      sessions: [feb],
      reports: [draftReport],
      payments: [],
      month: "2026-02",
    });
    expect(draftRows[0].nextAction).toBe("confirm-report");

    const sharedRows = buildStudentPipeline({
      students: [makeStudent("p", { billingPolicy: "session_count" })],
      sessions: [feb],
      reports: [{ ...janReport, pdfGeneratedAt: "2026-02-16T00:00:00.000Z" }],
      payments: [makePayment("p", {
        id: "pay-paid",
        month: "2026-01",
        reportId: janReport.id,
        totalCost: 200_000,
        status: "PAID",
        paidAt: "2026-01-25",
      })],
      month: "2026-02",
    });
    expect(sharedRows[0].nextAction).toBeNull();
  });

  it("laporan bulan lain yang tidak beririsan dengan sesi bulan terpilih tidak ikut terbawa", () => {
    const otherSession = makeSession("x", "2026-01-05", 100_000);
    const otherReport = makeReport("x", {
      id: "r-x-other",
      month: "2026-01",
      status: "confirmed",
      sessionIds: [otherSession.id],
      totalCost: 100_000,
    });
    const rows = buildStudentPipeline({
      students: [makeStudent("x", { billingPolicy: "monthly" })],
      sessions: [makeSession("x", "2026-02-10")],
      reports: [otherReport],
      payments: [makePayment("x", {
        id: "pay-x-other",
        month: "2026-01",
        reportId: otherReport.id,
        totalCost: 100_000,
      })],
      month: "2026-02",
    });
    // Laporan/tagihan Januari tidak beririsan dengan sesi Februari → tetap create-report.
    expect(rows[0].report).toBeUndefined();
    expect(rows[0].invoiceStatus).toBe("none");
    expect(rows[0].nextAction).toBe("create-report");
  });
});

describe("sortPipelineRows", () => {
  it("meletakkan baris butuh aksi lebih dulu, lalu piutang terbesar", () => {
    const idle = buildStudentPipeline({
      students: [makeStudent("idle")], sessions: [], reports: [], payments: [], month: MONTH,
    })[0];
    const small = buildStudentPipeline({
      students: [makeStudent("small")],
      sessions: [makeSession("small", "2026-06-10")],
      reports: [],
      payments: [],
      month: MONTH,
    })[0];
    const big = buildStudentPipeline({
      students: [makeStudent("big")],
      sessions: [],
      reports: [],
      payments: [makePayment("big", { totalCost: 900_000 })],
      month: MONTH,
    })[0];
    const sorted = sortPipelineRows([idle, small, big]);
    expect(sorted[0].student.id).toBe("big");   // piutang terbesar dulu
    expect(sorted[1].student.id).toBe("small"); // butuh aksi
    expect(sorted[2].student.id).toBe("idle");  // sinkron paling bawah
  });
});
