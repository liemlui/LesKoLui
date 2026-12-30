import { describe, expect, it } from "vitest";
import { buildInsightContext, calculateFinancialHistoryAverage } from "../lib/financialInsights";
import { isFinalReportUnshared } from "../lib/financeOverview";
import ringkasanTabSrc from "../screens/payments/RingkasanTab.tsx?raw";

describe("financial insight history", () => {
  it("uses real billable hours and session counts in the monthly average", () => {
    const average = calculateFinancialHistoryAverage([
      {
        potensi: 600_000,
        realisasi: 500_000,
        laba: 400_000,
        sessions: [{ durationHours: 1 }, { durationHours: 1.5 }],
      },
      {
        potensi: 300_000,
        realisasi: 300_000,
        laba: 250_000,
        sessions: [{ durationHours: 2 }],
      },
      {
        potensi: 900_000,
        realisasi: 700_000,
        laba: 550_000,
        sessions: [{ durationHours: 1 }, { durationHours: 1 }, { durationHours: 1 }],
      },
    ]);

    expect(average).toEqual({
      potensi: 600_000,
      realisasi: 500_000,
      laba: 400_000,
      jam: 2.5,
      sesi: 2,
    });
  });

  it("keeps an empty month in the denominator instead of inflating the baseline", () => {
    const average = calculateFinancialHistoryAverage([
      { potensi: 300_000, realisasi: 150_000, laba: 120_000, sessions: [{ durationHours: 1.5 }] },
      { potensi: 0, realisasi: 0, laba: 0, sessions: [] },
    ]);

    expect(average).toEqual({
      potensi: 150_000,
      realisasi: 75_000,
      laba: 60_000,
      jam: 0.8,
      sesi: 0.5,
    });
  });

  it("returns no baseline when there are no previous months", () => {
    expect(calculateFinancialHistoryAverage([])).toBeUndefined();
  });
});

describe("buildInsightContext unsharedFinalReports", () => {
  const reports: {
    studentId: string;
    status?: "draft" | "confirmed";
    pdfGeneratedAt?: string;
    sharedAt?: string;
  }[] = [
    { studentId: "s1", status: "confirmed", sharedAt: "2026-06-20T00:00:00.000Z" },
    { studentId: "s1", status: "confirmed", pdfGeneratedAt: "2026-06-20T00:00:00.000Z" },
    { studentId: "s1", status: "confirmed" },
    { studentId: "s1" },
    { studentId: "s1", status: "draft" },
  ];

  it("menyelaraskan hitungan dengan isFinalReportUnshared (sharedAt dihitung sudah dibagikan)", () => {
    const context = buildInsightContext({
      payments: [],
      reports,
      students: [],
      month: "2026-06",
      today: "2026-06-30",
    });

    expect(context.unsharedFinalReports).toBe(reports.filter((r) => isFinalReportUnshared(r)).length);
    expect(context.unsharedFinalReports).toBe(2);
  });
});

describe("RingkasanTab konteks piutang & kas", () => {
  it("menghitung umur tagihan dengan invoiceAgeDays, bukan bulan invoice + '-01'", () => {
    expect(ringkasanTabSrc).toMatch(
      /import\s*\{[^}]*\binvoiceAgeDays\b[^}]*\}\s*from\s*["']\.\.\/\.\.\/lib\/finance["']/,
    );
    expect(ringkasanTabSrc).toContain("invoiceAgeDays(r.payment, todayStr)");
    expect(ringkasanTabSrc).not.toMatch(/\.month\s*\+\s*["']-01["']/);
  });

  it("metrik kas hari ini dan minggu ini memakai tanggal pembayaran ternormalisasi", () => {
    expect(ringkasanTabSrc).toContain("tanggalPembayaran(p.paidAt) === todayStr");
    expect(ringkasanTabSrc).not.toMatch(/p\.paidAt\s*===\s*todayStr/);
    expect(ringkasanTabSrc).not.toMatch(/p\.paidAt\s*>=\s*currentWeek\[0\]/);
  });

  it("laba yang dikirim ke AI memakai laba akrual, bukan sisa kas", () => {
    // Satu basis dengan previousAvg.laba (akrual): currentAccrual.laba, bukan cash.laba.
    expect(ringkasanTabSrc).toContain("laba: currentAccrual?.laba ?? cash.laba");
    expect(ringkasanTabSrc).not.toMatch(/laba:\s*cash\.laba\s*,/);
  });
});
