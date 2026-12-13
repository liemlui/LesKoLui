import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { createSession } from "../db/repos/sessionRepo";
import { getReportById } from "../db/repos/reportRepo";
import {
  cancelSessionCountInvoice,
  createSessionCountInvoice,
  resetInvoiceAmountToAuto,
  updatePaymentAmountById,
} from "../db/repos/paymentRepo";

const RATE = 211_000;

async function seedPackage() {
  const sid = await createStudent({
    name: "Reset Otomatis",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    billingPolicy: "session_count",
    billingSessionCount: 2,
    active: true,
    enrolledAt: "2026-01-01",
  });
  for (const date of ["2026-08-02", "2026-08-04"]) {
    await createSession({
      studentId: sid, date, durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
  }
  const issued = await createSessionCountInvoice(sid);
  return { sid, issued };
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("kembalikan nominal tagihan ke otomatis", () => {
  it("mengembalikan paket yang diedit ke total laporan dan membuka jalan pembatalan", async () => {
    const { sid, issued } = await seedPackage();
    const report = (await getReportById(issued.reportId))!;
    await updatePaymentAmountById(issued.paymentId, RATE - 1);

    await resetInvoiceAmountToAuto(issued.paymentId);

    const payment = (await db.payments.get(issued.paymentId))!;
    expect(payment.totalCost).toBe(report.totalCost);
    expect(payment.source).toBe("auto");

    await cancelSessionCountInvoice(issued.paymentId);
    expect(await db.payments.get(issued.paymentId)).toBeUndefined();
    expect(await getReportById(issued.reportId)).toBeUndefined();
    expect(await db.sessions.where({ studentId: sid }).count()).toBe(2);
  });
});
