import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { createSession } from "../db/repos/sessionRepo";
import {
  InvoiceRestoreConfirmationRequired,
  cancelSessionCountInvoice,
  createSessionCountInvoice,
  listInvoiceCancellations,
  restoreCancelledInvoice,
} from "../db/repos";

const RATE = 100_000;

async function seedCancelledPackage() {
  const studentId = await createStudent({
    name: "Murid Paket",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    billingPolicy: "session_count",
    billingSessionCount: 2,
    active: true,
    enrolledAt: "2026-01-01",
  });
  const first = await createSession({
    studentId, date: "2026-08-02", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const second = await createSession({
    studentId, date: "2026-08-04", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const issued = await createSessionCountInvoice(studentId);
  await cancelSessionCountInvoice(issued.paymentId);
  const [cancellation] = await listInvoiceCancellations();
  return { studentId, first, second, snapshotId: cancellation.snapshotId, cancellation };
}

async function stripSessionDetails(snapshotId: string) {
  const entry = (await db.auditLog.get(snapshotId))!;
  const details = JSON.parse(entry.details!) as Record<string, unknown>;
  delete details.sessions;
  await db.auditLog.update(snapshotId, { details: JSON.stringify(details) });
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("restore paket: rincian sesi harus sama", () => {
  it("memulihkan paket yang tidak berubah", async () => {
    const { snapshotId } = await seedCancelledPackage();
    expect(await restoreCancelledInvoice(snapshotId)).toEqual({ status: "restored", kind: "package" });
  });

  it.each([
    ["durasi", async (id: string) => db.sessions.update(id, { durationHours: 2 })],
    ["tanggal", async (id: string) => db.sessions.update(id, { date: "2026-08-03" })],
    ["biaya", async (id: string) => db.sessions.update(id, { cost: 300_000 })],
    ["status", async (id: string) => db.sessions.update(id, { status: "NO_SHOW" })],
  ])("menolak bila %s sesi berubah dan menyebut sesinya", async (label, mutate) => {
    const { first, snapshotId } = await seedCancelledPackage();
    await mutate(first);
    await expect(restoreCancelledInvoice(snapshotId)).rejects.toThrow(label);
  });

  it("menolak bila murid sesi berubah", async () => {
    const { first, snapshotId } = await seedCancelledPackage();
    const other = await createStudent({
      name: "Murid Lain", level: "MYP", subjects: ["Math"],
      parentContact: { phone: "0800000001" }, hourlyRate: RATE,
      billingPolicy: "monthly", active: true, enrolledAt: "2026-01-01",
    });
    await db.sessions.update(first, { studentId: other });
    await expect(restoreCancelledInvoice(snapshotId)).rejects.toThrow("murid berubah");
  });
});

describe("restore snapshot lama tanpa rincian sesi", () => {
  it("tidak memulihkan diam-diam meski total sama; wajib konfirmasi", async () => {
    const { snapshotId } = await seedCancelledPackage();
    await stripSessionDetails(snapshotId);

    await expect(restoreCancelledInvoice(snapshotId))
      .rejects.toBeInstanceOf(InvoiceRestoreConfirmationRequired);
    await expect(restoreCancelledInvoice(snapshotId, { confirmUnverifiable: true }))
      .resolves.toEqual({ status: "restored", kind: "package" });
  });

  it("memakai rincian per sesi dari laporan bila snapshot tidak menyimpannya", async () => {
    const { first, second, snapshotId } = await seedCancelledPackage();
    const rows = await db.sessions.bulkGet([first, second]);
    const entry = (await db.auditLog.get(snapshotId))!;
    const details = JSON.parse(entry.details!) as {
      sessions?: unknown;
      report?: { sessionSnapshots?: unknown };
    };
    delete details.sessions;
    details.report = {
      ...(details.report ?? {}),
      sessionSnapshots: rows
        .filter((row): row is NonNullable<typeof row> => Boolean(row))
        .map((row) => ({
          id: row.id, date: row.date, durationHours: row.durationHours,
          cost: row.cost, studentId: row.studentId, status: row.status,
        })),
    };
    await db.auditLog.update(snapshotId, { details: JSON.stringify(details) });
    await db.sessions.update(first, { durationHours: 2 });

    await expect(restoreCancelledInvoice(snapshotId)).rejects.toThrow("sesi berubah");
  });

  it("menolak bila total jam/biaya berbeda, bahkan dengan konfirmasi", async () => {
    const { first, snapshotId } = await seedCancelledPackage();
    await stripSessionDetails(snapshotId);
    await db.sessions.update(first, { cost: 300_000 });

    await expect(restoreCancelledInvoice(snapshotId, { confirmUnverifiable: true }))
      .rejects.toThrow("total sesi sekarang");
  });
});
