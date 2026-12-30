import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { createSession } from "../db/repos/sessionRepo";
import {
  InvoiceRestoreConfirmationRequired,
  UnlinkedInvoiceDecisionRequired,
  cancelReportInvoice,
  correctDuplicateReportInvoice,
  getPaymentByReport,
  issueReportInvoice,
  linkUnlinkedInvoiceToReport,
  listInvoiceCancellations,
  listPaymentsByReport,
  restoreCancelledInvoice,
  syncReportPayment,
} from "../db/repos";
import type { MonthlyReport, Payment } from "../db/types";

const RATE = 100_000;

async function seedReport(options: { status?: "draft" | "confirmed"; totalCost?: number } = {}) {
  const studentId = await createStudent({
    name: "Murid Integritas",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    billingPolicy: "monthly",
    active: true,
    enrolledAt: "2026-01-01",
  });
  const s1 = await createSession({
    studentId, date: "2026-06-02", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const s2 = await createSession({
    studentId, date: "2026-06-04", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const id = crypto.randomUUID();
  const report: MonthlyReport = {
    id,
    studentId,
    month: "2026-06",
    periodStart: "2026-06-01",
    periodEnd: "2026-06-30",
    ...(options.status === undefined ? {} : { status: options.status }),
    billingMode: "monthly",
    sessionIds: [s1, s2],
    templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "",
    totalHours: 2,
    totalCost: options.totalCost ?? 2 * RATE,
    createdAt: "2026-06-30T00:00:00.000Z",
  };
  await db.reports.add(report);
  return { studentId, report, s1, s2 };
}

async function addLinkedPayment(
  studentId: string,
  reportId: string,
  patch: Partial<Payment> = {},
): Promise<Payment> {
  const payment: Payment = {
    id: crypto.randomUUID(),
    studentId,
    month: "2026-06",
    totalCost: 2 * RATE,
    status: "UNPAID",
    source: "auto",
    reportId,
    periodStart: "2026-06-01",
    periodEnd: "2026-06-30",
    createdAt: "2026-06-30T00:00:00.000Z",
    ...patch,
  };
  await db.payments.add(payment);
  return payment;
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("penerbitan tagihan: keputusan tagihan manual/PAID belum terhubung", () => {
  it("laporan total 0 ditolak tanpa tagihan, perubahan status, atau audit", async () => {
    const { report } = await seedReport({ totalCost: 0 });

    const result = await issueReportInvoice(report.id);

    expect(result).toEqual({ status: "no-value", reportId: report.id });
    expect(await listPaymentsByReport(report.id)).toHaveLength(0);
    expect(await db.payments.where("studentId").equals(report.studentId).toArray()).toHaveLength(0);
    expect((await db.reports.get(report.id))!.status).toBeUndefined();
    expect(await db.auditLog.toArray()).toHaveLength(0);
  });

  it("tidak membuat tagihan kedua tanpa keputusan; (a) tidak membuat, (b) membuat terpisah", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    await db.payments.add({
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "UNPAID", source: "manual",
    });

    const blocker = await issueReportInvoice(report.id);
    expect(blocker.status).toBe("needs-decision");
    expect(await listPaymentsByReport(report.id)).toHaveLength(0);
    expect((await db.payments.toArray()).filter((p) => p.studentId === studentId)).toHaveLength(1);

    const covered = await issueReportInvoice(report.id, { decision: "covered" });
    expect(covered.status).toBe("covered");
    expect(await listPaymentsByReport(report.id)).toHaveLength(0);

    const separate = await issueReportInvoice(report.id, { decision: "separate" });
    expect(separate.status).toBe("created");
    const linked = await listPaymentsByReport(report.id);
    expect(linked).toHaveLength(1);
    expect(linked[0]).toMatchObject({ totalCost: 2 * RATE, status: "UNPAID", source: "auto" });
    const manual = (await db.payments.toArray()).find((p) => !p.reportId)!;
    expect(manual).toMatchObject({ totalCost: 150_000, status: "UNPAID", source: "manual" });
  });

  it("keputusan atau pilihan tercakup tidak mengubah status laporan statusless", async () => {
    const { studentId, report } = await seedReport();
    await db.payments.add({
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "UNPAID", source: "manual",
    });
    const decision = await issueReportInvoice(report.id);
    expect(decision.status).toBe("needs-decision");
    expect((await db.reports.get(report.id))!.status).toBeUndefined();
    await issueReportInvoice(report.id, { decision: "covered" });
    expect((await db.reports.get(report.id))!.status).toBeUndefined();
  });

  it("membatalkan seluruh penerbitan bila status lama bentrok dengan laporan lain", async () => {
    const { report } = await seedReport();
    await db.reports.add({
      ...report,
      id: crypto.randomUUID(),
      status: "confirmed",
      createdAt: "2026-06-29T00:00:00.000Z",
    });

    await expect(issueReportInvoice(report.id)).rejects.toThrow("bertumpuk");
    expect((await db.reports.get(report.id))!.status).toBeUndefined();
    expect(await listPaymentsByReport(report.id)).toHaveLength(0);
    expect((await db.auditLog.toArray()).some((entry) => entry.action === "report.confirm")).toBe(false);
  });

  it("tagihan PAID belum terhubung juga memblokir dan tetap tidak berubah", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    await db.payments.add({
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 175_000, status: "PAID", source: "auto", paidAt: "2026-06-12",
    });

    const blocker = await issueReportInvoice(report.id);
    expect(blocker.status).toBe("needs-decision");
    expect(await listPaymentsByReport(report.id)).toHaveLength(0);

    await issueReportInvoice(report.id, { decision: "separate" });
    const old = (await db.payments.toArray()).find((payment) => !payment.reportId)!;
    expect(old).toMatchObject({ totalCost: 175_000, status: "PAID", paidAt: "2026-06-12" });
    expect(await listPaymentsByReport(report.id)).toHaveLength(1);
  });

  it("menerbitkan tagihan dari laporan statusless dan menulis status final eksplisit + audit", async () => {
    const { report } = await seedReport();
    const result = await issueReportInvoice(report.id);
    expect(result.status).toBe("created");
    expect((await db.reports.get(report.id))!.status).toBe("confirmed");
    const actions = (await db.auditLog.toArray()).map((entry) => entry.action);
    expect(actions).toContain("report.confirm");
    expect(actions).toContain("payment.issue");
  });

  it("menolak menerbitkan tagihan dari laporan draft tanpa mutasi, penautan, atau audit", async () => {
    const { report } = await seedReport({ status: "draft" });

    await expect(issueReportInvoice(report.id)).rejects.toThrow("Laporan masih draft");

    expect(await listPaymentsByReport(report.id)).toHaveLength(0);
    expect(await db.payments.toArray()).toHaveLength(0);
    expect(await db.auditLog.toArray()).toHaveLength(0);
    expect((await db.reports.get(report.id))!.status).toBe("draft");
  });

  it("menolak menautkan tagihan lama ke laporan draft", async () => {
    const { studentId, report } = await seedReport({ status: "draft" });
    const manual: Payment = {
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "UNPAID", source: "manual",
    };
    await db.payments.add(manual);

    await expect(linkUnlinkedInvoiceToReport(manual.id, report.id)).rejects.toThrow("Laporan masih draft");

    expect((await db.payments.get(manual.id))!.reportId).toBeUndefined();
    expect(await db.auditLog.toArray()).toHaveLength(0);
    expect((await db.reports.get(report.id))!.status).toBe("draft");
  });

  it("menautkan tagihan lama ke laporan statusless tetap mengubahnya menjadi final eksplisit", async () => {
    const { studentId, report } = await seedReport();
    const manual: Payment = {
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "UNPAID", source: "manual",
    };
    await db.payments.add(manual);

    await linkUnlinkedInvoiceToReport(manual.id, report.id);

    expect((await db.payments.get(manual.id))!.reportId).toBe(report.id);
    expect((await db.reports.get(report.id))!.status).toBe("confirmed");
  });

  it("menautkan tagihan lama hanya mengubah reportId, bukan nominal/periode/status", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const manual: Payment = {
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "PAID", source: "manual", paidAt: "2026-06-10",
    };
    await db.payments.add(manual);

    await linkUnlinkedInvoiceToReport(manual.id, report.id);

    const after = (await db.payments.get(manual.id))!;
    expect(after.reportId).toBe(report.id);
    expect(after.totalCost).toBe(150_000);
    expect(after.status).toBe("PAID");
    expect(after.source).toBe("manual");
    expect(after.paidAt).toBe("2026-06-10");
    expect(after.periodStart).toBeUndefined();
    expect(after.periodEnd).toBeUndefined();
  });
});

describe("satu laporan satu tagihan", () => {
  it("menolak penyelarasan dan pembatalan biasa saat ada dua tagihan, lalu mengoreksi satu", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const unpaid = await addLinkedPayment(studentId, report.id);
    const paid = await addLinkedPayment(studentId, report.id, { status: "PAID", paidAt: "2026-06-20" });

    await expect(syncReportPayment(report)).rejects.toThrow("Koreksi duplikat");
    await expect(cancelReportInvoice(unpaid.id)).rejects.toThrow("Koreksi duplikat");

    await correctDuplicateReportInvoice(unpaid.id, "baris ganda");
    expect(await db.payments.get(unpaid.id)).toBeUndefined();
    expect(await db.payments.get(paid.id)).toBeDefined();
    const [cancellation] = await listInvoiceCancellations();
    expect(cancellation).toMatchObject({ orphan: false, duplicateCorrection: true });

    await expect(restoreCancelledInvoice(cancellation.snapshotId))
      .rejects.toThrow("sudah ada tagihan lain");
  });

  it("mengoreksi salah satu dari dua tagihan PAID tanpa menyentuh yang lain", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const first = await addLinkedPayment(studentId, report.id, { status: "PAID", paidAt: "2026-06-10" });
    const second = await addLinkedPayment(studentId, report.id, { status: "PAID", paidAt: "2026-06-11" });

    await correctDuplicateReportInvoice(first.id, "transfer tercatat dua kali");

    expect(await db.payments.get(first.id)).toBeUndefined();
    expect(await db.payments.get(second.id)).toMatchObject({ status: "PAID", paidAt: "2026-06-11" });
    expect(await listPaymentsByReport(report.id)).toHaveLength(1);
  });

  it("menolak koreksi duplikat untuk tagihan manual", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    await addLinkedPayment(studentId, report.id);
    const manual = await addLinkedPayment(studentId, report.id, { source: "manual" });
    await expect(correctDuplicateReportInvoice(manual.id, "coba"))
      .rejects.toThrow("manual");
  });

  it("tidak mengubah nominal/periode tagihan PAID atau manual saat diselaraskan", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const paid = await addLinkedPayment(studentId, report.id, {
      status: "PAID", paidAt: "2026-06-20", totalCost: 111_000,
      periodStart: "2026-06-02", periodEnd: "2026-06-04",
    });
    await syncReportPayment({ ...report, totalCost: 999_000, periodStart: "2026-06-01", periodEnd: "2026-06-30" });
    const afterPaid = (await db.payments.get(paid.id))!;
    expect(afterPaid.totalCost).toBe(111_000);
    expect(afterPaid.periodStart).toBe("2026-06-02");
    expect(afterPaid.periodEnd).toBe("2026-06-04");
  });

  it("tidak mengubah nominal/periode tagihan manual yang tertaut", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const manual = await addLinkedPayment(studentId, report.id, {
      source: "manual", totalCost: 222_000,
      periodStart: "2026-06-02", periodEnd: "2026-06-04",
    });
    await syncReportPayment({ ...report, totalCost: 999_000, periodStart: "2026-06-01", periodEnd: "2026-06-30" });
    const after = (await db.payments.get(manual.id))!;
    expect(after.totalCost).toBe(222_000);
    expect(after.periodStart).toBe("2026-06-02");
    expect(after.periodEnd).toBe("2026-06-04");
    expect(after.source).toBe("manual");
  });
});

describe("yatim", () => {
  it("membatalkan yatim UNPAID dan memulihkannya hanya dengan konfirmasi khusus", async () => {
    const { studentId } = await seedReport({ status: "confirmed" });
    const orphan: Payment = {
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 175_000, status: "UNPAID", source: "auto",
      reportId: "laporan-yang-sudah-hilang",
    };
    await db.payments.add(orphan);

    await cancelReportInvoice(orphan.id);
    expect(await db.payments.get(orphan.id)).toBeUndefined();
    const [cancellation] = await listInvoiceCancellations();
    expect(cancellation).toMatchObject({ orphan: true });

    await expect(restoreCancelledInvoice(cancellation.snapshotId))
      .rejects.toBeInstanceOf(InvoiceRestoreConfirmationRequired);
    await restoreCancelledInvoice(cancellation.snapshotId, { confirmOrphan: true });
    expect(await db.payments.get(orphan.id)).toMatchObject({ totalCost: 175_000, status: "UNPAID" });
  });

  it("menolak membatalkan yatim PAID", async () => {
    const { studentId } = await seedReport({ status: "confirmed" });
    const orphan: Payment = {
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 175_000, status: "PAID", source: "auto", paidAt: "2026-06-10",
      reportId: "laporan-yang-sudah-hilang",
    };
    await db.payments.add(orphan);
    await expect(cancelReportInvoice(orphan.id)).rejects.toThrow("lunas");
    expect(await db.payments.get(orphan.id)).toBeDefined();
  });
});

describe("penerbitan bersamaan", () => {
  it("dua penerbitan bersamaan tetap menghasilkan satu tagihan", async () => {
    const { report } = await seedReport({ status: "confirmed" });
    await Promise.all([issueReportInvoice(report.id), issueReportInvoice(report.id)]);
    expect(await listPaymentsByReport(report.id)).toHaveLength(1);
  });
});

describe("adopsi invoice otomatis lama (pemilik 2026-12-30: nilai uang harus sama)", () => {
  it("menyelaraskan totalCost invoice auto UNPAID yang diadopsi ke total laporan", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    const legacyId = crypto.randomUUID();
    await db.payments.add({
      id: legacyId, studentId, month: "2026-06", totalCost: 150_000,
      status: "UNPAID", source: "auto", createdAt: "2026-06-15T00:00:00.000Z",
    });

    const result = await issueReportInvoice(report.id);

    expect(result).toEqual({ status: "created", reportId: report.id, paymentId: legacyId });
    const adopted = await db.payments.get(legacyId);
    expect(adopted?.reportId).toBe(report.id);
    expect(adopted?.totalCost).toBe(report.totalCost);
    expect(await db.payments.count()).toBe(1);
  });
});

describe("penolakan keputusan tanpa UI", () => {
  it("sync melempar keputusan saat ada tagihan manual belum terhubung", async () => {
    const { studentId, report } = await seedReport({ status: "confirmed" });
    await db.payments.add({
      id: crypto.randomUUID(), studentId, month: "2026-06",
      totalCost: 150_000, status: "UNPAID", source: "manual",
    });
    await expect(syncReportPayment(report)).rejects.toBeInstanceOf(UnlinkedInvoiceDecisionRequired);
    expect(await getPaymentByReport(report.id)).toBeUndefined();
  });
});
