import { describe, expect, it } from "vitest";
import { buildTagihanRows } from "../lib/financeRows";
import { buildFinanceOverview } from "../lib/financeOverview";
import { buildReportPipelineHealth } from "../lib/reportPipelineHealth";
import type { MonthlyReport, Payment, Student } from "../db/types";

const TODAY = "2026-12-15";
const MONTH = "2026-12";

function student(id: string, name: string): Student {
  return {
    id, name, level: "MYP", subjects: ["Math"],
    parentContact: { phone: "0800000000" }, hourlyRate: 100_000,
    active: true, enrolledAt: "2026-01-01",
  };
}

function report(patch: Partial<MonthlyReport> & Pick<MonthlyReport, "id" | "studentId" | "month">): MonthlyReport {
  return {
    periodStart: `${patch.month}-01`,
    periodEnd: `${patch.month}-28`,
    status: "confirmed",
    billingMode: "monthly",
    sessionIds: [`sesi-${patch.id}`],
    templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "",
    totalHours: 1,
    totalCost: 100_000,
    createdAt: `${patch.month}-28T00:00:00.000Z`,
    ...patch,
  };
}

function payment(patch: Partial<Payment> & Pick<Payment, "id" | "studentId" | "month" | "totalCost">): Payment {
  return {
    status: "UNPAID",
    source: "auto",
    createdAt: `${patch.month}-28T00:00:00.000Z`,
    ...patch,
  };
}

describe("buildReportPipelineHealth - cockpit siklus laporan", () => {
  const students = [student("s1", "Andi"), student("s2", "Bela")];
  const reports: MonthlyReport[] = [
    report({ id: "r-draft", studentId: "s1", month: "2026-09", status: "draft", periodEnd: "2026-09-30" }),
    report({ id: "r-final", studentId: "s1", month: "2026-10", periodEnd: "2026-10-31", totalCost: 400_000 }),
    report({
      id: "r-paid", studentId: "s2", month: "2026-10", periodEnd: "2026-10-31",
      pdfGeneratedAt: "2026-11-01T00:00:00.000Z", totalCost: 200_000,
    }),
    report({
      id: "r-legacy", studentId: "s2", month: "2026-08", periodEnd: "2026-08-31",
      status: undefined, totalCost: 150_000,
    }),
    report({
      id: "r-shared", studentId: "s1", month: "2026-07", periodEnd: "2026-07-31",
      sharedAt: "2026-08-01T00:00:00.000Z", totalCost: 100_000,
    }),
  ];
  const payments: Payment[] = [
    payment({
      id: "p-paid", studentId: "s2", month: "2026-10", totalCost: 200_000,
      status: "PAID", paidAt: "2026-11-05", reportId: "r-paid",
    }),
    payment({
      id: "p-orphan-unpaid", studentId: "s1", month: "2026-09", totalCost: 250_000,
      reportId: "laporan-hilang-1", dueAt: "2026-09-30", periodEnd: "2026-09-30",
    }),
    payment({
      id: "p-orphan-paid", studentId: "s2", month: "2026-08", totalCost: 175_000,
      status: "PAID", paidAt: "2026-08-10", reportId: "laporan-hilang-2",
    }),
  ];
  const rows = buildTagihanRows({
    payments, students, reports, packages: [], hariIni: TODAY,
  });
  const overview = buildFinanceOverview({ month: MONTH, rows, cash: [], reports });
  const health = buildReportPipelineHealth({
    month: MONTH, rows, reports, payments, sessions: [], students, today: TODAY,
  });

  it("empat angka sesuai definisi dan setara financeOverview untuk populasi yang sama", () => {
    expect(health.counts).toEqual({
      draftReports: 1,
      finalWithoutPdf: 2,
      readyToBill: 3,
      orphanInvoices: 2,
    });
    expect(health.counts.finalWithoutPdf).toBe(overview.laporanBelumDibagikan);
    expect(health.counts.readyToBill).toBe(overview.jumlahBelumDitagih);
    expect(health.overview).toEqual({
      jumlahBelumDitagih: overview.jumlahBelumDitagih,
      laporanBelumDibagikan: overview.laporanBelumDibagikan,
    });
  });

  it("jumlah item tiap jenis sama dengan angka yang ditampilkan", () => {
    expect(health.items.filter((item) => item.kind === "draft-report")).toHaveLength(1);
    expect(health.items.filter((item) => item.kind === "final-no-pdf"))
      .toHaveLength(overview.laporanBelumDibagikan);
    expect(health.items.filter((item) => item.kind === "ready-to-bill"))
      .toHaveLength(overview.jumlahBelumDitagih);
    expect(health.items.filter((item) => item.kind === "orphan-invoice")).toHaveLength(2);
    expect(health.items).toHaveLength(8);
  });

  it("laporan statusless dihitung final, laporan ber-sharedAt tidak dihitung belum dibagikan", () => {
    const finalIds = health.items.filter((item) => item.kind === "final-no-pdf").map((item) => item.studentName + item.month);
    expect(finalIds).toContain("Bela2026-08");
    expect(finalIds).not.toContain("Andi2026-07"); // sharedAt terisi
    expect(health.items.filter((item) => item.kind === "draft-report").map((item) => item.studentName))
      .toEqual(["Andi"]);
  });

  it("baris draf bukan ready-to-bill; laporan draf hanya muncul dari daftar laporan", () => {
    const drafRow = rows.find((row) => row.refs.reportId === "r-draft");
    expect(drafRow?.keadaan).toBe("draf");
    const ready = health.items.filter((item) => item.kind === "ready-to-bill");
    expect(ready.some((item) => item.href === "/report?reportId=r-draft")).toBe(false);
    const drafts = health.items.filter((item) => item.kind === "draft-report");
    expect(drafts).toHaveLength(1);
    expect(drafts[0].href).toBe("/report?reportId=r-draft");
  });

  it("daftar memuat umur, nominal sumber, dan tautan ke layar yang menangani", () => {
    const oldest = health.items[0];
    expect(oldest).toMatchObject({
      kind: "ready-to-bill",
      studentName: "Andi",
      month: "2026-07",
      ageDays: 137,
      amount: 100_000,
      href: "/report?reportId=r-shared",
    });
    const orphan = health.items.find((item) => item.key === "orphan:p-orphan-unpaid")!;
    expect(orphan).toMatchObject({
      studentName: "Andi",
      ageDays: 76,
      amount: 250_000,
      detail: "Belum dibayar · laporan tidak ada",
      href: "/payments?tab=tagihan&studentId=s1",
    });
    const orphanPaid = health.items.find((item) => item.key === "orphan:p-orphan-paid")!;
    expect(orphanPaid).toMatchObject({ ageDays: 0, detail: "Lunas · laporan tidak ada" });
  });

  it("kalimat putusan menyebut jumlah dan item tertua tanpa nominal", () => {
    expect(health.decision).toContain("8 item");
    expect(health.decision).toContain("137 hari");
    expect(health.decision).not.toMatch(/Rp/);
  });

  it("tanpa data, semua angka nol dan ada kalimat tenang", () => {
    const kosong = buildReportPipelineHealth({
      month: MONTH, rows: [], reports: [], payments: [], sessions: [], students: [], today: TODAY,
    });
    expect(kosong.counts).toEqual({
      draftReports: 0, finalWithoutPdf: 0, readyToBill: 0, orphanInvoices: 0,
    });
    expect(kosong.items).toEqual([]);
    expect(kosong.decision).toBe("Tidak ada antrean siklus laporan yang menunggu.");
  });
});
