import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { listLegacyMonthlyNoShows } from "../db/repos/sessionRepo";
import { tampilkanKebijakanTagihan } from "../screens/home/manageSessionForm";
import sheetSrc from "../screens/home/ManageSessionSheet.tsx?raw";
import tagihanSrc from "../screens/payments/TagihanTab.tsx?raw";

const RATE = 100_000;

function session(id: string, studentId: string, date: string, options: {
  billable?: boolean; status?: "NO_SHOW" | "DONE";
} = {}) {
  return {
    id,
    studentId,
    date,
    durationHours: 1,
    subjects: ["Math"],
    shortNote: "",
    status: options.status ?? ("NO_SHOW" as const),
    noShowBillable: options.billable ?? true,
    rateSnapshot: RATE,
    cost: RATE,
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: `${date}T00:00:00.000Z`,
  };
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("no-show lama murid bulanan", () => {
  it("hanya menampilkan yang belum tercakup tagihan, termasuk draf/laporan tanpa tagihan", async () => {
    const monthly = await createStudent({
      name: "Bulanan", level: "MYP", subjects: ["Math"],
      parentContact: { phone: "0800000000" }, hourlyRate: RATE,
      billingPolicy: "monthly", active: true, enrolledAt: "2026-01-01",
    });
    const pkg = await createStudent({
      name: "Paket", level: "MYP", subjects: ["Math"],
      parentContact: { phone: "0800000001" }, hourlyRate: RATE,
      billingPolicy: "session_count", billingSessionCount: 2,
      active: true, enrolledAt: "2026-01-01",
    });

    await db.sessions.bulkAdd([
      session("m-plain", monthly, "2026-05-01"),
      session("m-draft", monthly, "2026-05-02"),
      session("m-final-noinvoice", monthly, "2026-05-03"),
      session("m-paid", monthly, "2026-05-04"),
      session("m-manual", monthly, "2026-05-05"),
      session("m-not-billable", monthly, "2026-05-06", { billable: false }),
      session("p-plain", pkg, "2026-05-07"),
    ] as never);

    await db.reports.bulkAdd([
      {
        id: "rep-draft", studentId: monthly, month: "2026-05", periodStart: "2026-05-01", periodEnd: "2026-05-31",
        status: "draft", sessionIds: ["m-draft"], templateKey: { themeId: "blue", layoutId: "cards" },
        summaryText: "", totalHours: 1, totalCost: RATE, createdAt: "2026-05-31T00:00:00.000Z",
      },
      {
        id: "rep-final", studentId: monthly, month: "2026-05", periodStart: "2026-05-01", periodEnd: "2026-05-31",
        status: "confirmed", sessionIds: ["m-final-noinvoice"], templateKey: { themeId: "blue", layoutId: "cards" },
        summaryText: "", totalHours: 1, totalCost: RATE, createdAt: "2026-05-31T00:00:00.000Z",
      },
      {
        id: "rep-paid", studentId: monthly, month: "2026-05", periodStart: "2026-05-01", periodEnd: "2026-05-31",
        status: "confirmed", sessionIds: ["m-paid"], templateKey: { themeId: "blue", layoutId: "cards" },
        summaryText: "", totalHours: 1, totalCost: RATE, createdAt: "2026-05-31T00:00:00.000Z",
      },
    ] as never);
    await db.payments.bulkAdd([
      {
        id: "pay-paid", studentId: monthly, month: "2026-05", totalCost: RATE,
        status: "PAID", source: "auto", reportId: "rep-paid", paidAt: "2026-05-31",
        createdAt: "2026-05-31T00:00:00.000Z",
      },
      {
        id: "pay-manual", studentId: monthly, month: "2026-05", totalCost: RATE,
        status: "UNPAID", source: "manual", createdAt: "2026-05-31T00:00:00.000Z",
      },
    ] as never);

    const rows = await listLegacyMonthlyNoShows();
    expect(rows.map((row) => row.session.id)).toEqual([
      "m-plain", "m-draft", "m-final-noinvoice", "m-manual",
    ]);
    expect(rows.every((row) => row.student.billingPolicy !== "session_count")).toBe(true);
  });

  it("toggle tetap tagihkan hanya untuk murid paket dan dipakai sheet", () => {
    expect(tampilkanKebijakanTagihan({ billingPolicy: "session_count" })).toBe(true);
    expect(tampilkanKebijakanTagihan({ billingPolicy: "monthly" })).toBe(false);
    expect(tampilkanKebijakanTagihan(undefined)).toBe(false);
    expect(sheetSrc).toContain("tampilkanKebijakanTagihan");
    expect(sheetSrc).toContain('aksiTerpilih.id === "tidak-hadir" && bolehTetapTagih');
    expect(tagihanSrc).toContain("listLegacyMonthlyNoShows");
    expect(tagihanSrc).toContain("No-show lama — periksa dulu");
    expect(tagihanSrc).toContain("Daftar ini tidak menagih otomatis");
  });
});
