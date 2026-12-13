import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { createSession, deleteSession, updateSession } from "../db/repos/sessionRepo";
import { discardReport, upsertReport } from "../db/repos/reportRepo";
import { applyAiNarrativeBatch } from "../db/repos/aiRepo";
import {
  getPaymentByReport,
  markPaymentTransferredById,
  syncReportPayment,
  updatePaymentAmountById,
} from "../db/repos/paymentRepo";

const RATE = 137_000;
const PERIOD = { periodStart: "2026-06-01", periodEnd: "2026-06-30" };

async function seedReport() {
  const sid = await createStudent({
    name: "Guard Final",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    billingPolicy: "monthly",
    active: true,
    enrolledAt: "2026-01-01",
  });
  const s1 = await createSession({
    studentId: sid, date: "2026-06-02", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const s2 = await createSession({
    studentId: sid, date: "2026-06-04", durationHours: 1.5,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const totalCost = ((await db.sessions.get(s1))?.cost ?? 0) + ((await db.sessions.get(s2))?.cost ?? 0);
  const rid = crypto.randomUUID();
  await upsertReport({
    id: rid,
    studentId: sid,
    month: "2026-06",
    ...PERIOD,
    status: "confirmed",
    billingMode: "monthly",
    sessionIds: [s1, s2],
    templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "ringkasan final",
    totalHours: 2.5,
    totalCost,
    createdAt: "2026-06-30T00:00:00.000Z",
  });
  return { sid, s1, s2, rid, totalCost };
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("guard laporan/tagihan final (audit 2026-12-13)", () => {
  it("upsertReport menolak perubahan total/sesi laporan final, tetapi mengizinkan teks", async () => {
    const { rid, s1, totalCost } = await seedReport();
    const current = (await db.reports.get(rid))!;

    await expect(
      upsertReport({ ...current, sessionIds: [s1], totalCost: 1, totalHours: 1 }),
    ).rejects.toThrow("tidak boleh mengubah cakupan");

    await expect(upsertReport({ ...current, summaryText: "teks baru" })).resolves.toBe(rid);
    const after = await db.reports.get(rid);
    expect(after?.totalCost).toBe(totalCost);
    expect(after?.summaryText).toBe("teks baru");
  });

  it("updatePaymentAmountById menolak nominal invoice PAID", async () => {
    const { sid, rid, totalCost } = await seedReport();
    await syncReportPayment({ id: rid, studentId: sid, month: "2026-06", ...PERIOD, totalCost, billingMode: "monthly" });
    const payment = (await getPaymentByReport(rid))!;
    await markPaymentTransferredById(payment.id);

    await expect(updatePaymentAmountById(payment.id, 1)).rejects.toThrow("sudah lunas");
    expect((await db.payments.get(payment.id))?.totalCost).toBe(totalCost);
  });

  it("discardReport menolak laporan final", async () => {
    const { rid } = await seedReport();
    await expect(discardReport(rid)).rejects.toThrow("Laporan final tidak dapat dihapus");
    expect(await db.reports.get(rid)).toBeTruthy();
  });

  it("klik lunas kedua tidak memindahkan paidAt", async () => {
    const { sid, rid, totalCost } = await seedReport();
    await syncReportPayment({ id: rid, studentId: sid, month: "2026-06", ...PERIOD, totalCost, billingMode: "monthly" });
    const payment = (await getPaymentByReport(rid))!;
    await markPaymentTransferredById(payment.id, "transfer", "2026-01-10");
    await markPaymentTransferredById(payment.id, "transfer", "2026-02-10");
    expect((await db.payments.get(payment.id))?.paidAt).toBe("2026-01-10");
  });

  it("sesi yang sudah masuk laporan final tidak bisa diubah atau dihapus", async () => {
    const { s1, s2 } = await seedReport();
    await expect(updateSession(s1, { durationHours: 2 })).rejects.toThrow("sudah masuk laporan final");
    await expect(deleteSession(s2)).rejects.toThrow("sudah masuk laporan final");
  });

  it("AI boleh menulis sebelum dibagikan, tetapi tidak setelah ditandai dibagikan", async () => {
    const { rid } = await seedReport();
    const initial = (await db.reports.get(rid))!;

    await applyAiNarrativeBatch(initial, [], { summaryText: "ringkasan AI" });
    const afterAi = (await db.reports.get(rid))!;
    expect(afterAi.summaryText).toBe("ringkasan AI");

    await upsertReport({ ...afterAi, sharedAt: "2026-07-01T00:00:00.000Z", pdfGeneratedAt: "2026-07-01T00:00:00.000Z" });
    const shared = (await db.reports.get(rid))!;
    await expect(applyAiNarrativeBatch(shared, [], { summaryText: "lagi" })).rejects.toThrow("sudah ditandai dibagikan");
    await expect(upsertReport({ ...shared, summaryText: "diubah setelah dibagikan" })).rejects.toThrow("sudah ditandai dibagikan");
  });
});
