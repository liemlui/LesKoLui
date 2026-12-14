import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import { createSession } from "../db/repos/sessionRepo";
import { upsertReport } from "../db/repos/reportRepo";
import { createSessionCountInvoice } from "../db/repos/paymentRepo";
import type { MonthlyReport } from "../db/types";

const RATE = 125_000;
const PERIOD = { periodStart: "2026-08-01", periodEnd: "2026-08-31" };

async function seedStudent(policy: "monthly" | "session_count" = "monthly") {
  const sid = await createStudent({
    name: "Finalisasi Laporan",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000001" },
    hourlyRate: RATE,
    billingPolicy: policy,
    ...(policy === "session_count" ? { billingSessionCount: 2 } : {}),
    active: true,
    enrolledAt: "2026-01-01",
  });
  const s1 = await createSession({
    studentId: sid, date: "2026-08-04", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  const s2 = await createSession({
    studentId: sid, date: "2026-08-06", durationHours: 1,
    subjects: ["Math"], shortNote: "", status: "DONE",
  });
  return { sid, s1, s2 };
}

function draft(sid: string, s1: string, s2: string, overrides: Partial<MonthlyReport> = {}): MonthlyReport {
  return {
    id: crypto.randomUUID(),
    studentId: sid,
    month: "2026-08",
    ...PERIOD,
    status: "draft",
    billingMode: "monthly",
    sessionIds: [s1, s2],
    templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "",
    totalHours: 2,
    totalCost: 2 * RATE,
    createdAt: "2026-08-31T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("finalisasi laporan — confirmedAt dan audit (F-I)", () => {
  it("draft → final mengisi confirmedAt dan menulis satu audit report.finalize", async () => {
    const { sid, s1, s2 } = await seedStudent();
    const row = draft(sid, s1, s2);
    await upsertReport(row);
    expect((await db.reports.get(row.id))?.confirmedAt).toBeUndefined();

    await upsertReport({ ...row, status: "confirmed" });
    const finalized = (await db.reports.get(row.id))!;
    expect(finalized.confirmedAt).toBeTruthy();
    const audits = await db.auditLog.where("action").equals("report.finalize").toArray();
    expect(audits).toHaveLength(1);
    expect(audits[0].entityId).toBe(row.id);
    expect(JSON.parse(audits[0].details ?? "{}")).toMatchObject({
      totalCost: 2 * RATE, sessionCount: 2, billingMode: "monthly",
    });
  });

  it("perubahan teks laporan final tidak mengubah confirmedAt dan tidak menggandakan audit", async () => {
    const { sid, s1, s2 } = await seedStudent();
    const row = draft(sid, s1, s2);
    await upsertReport(row);
    await upsertReport({ ...row, status: "confirmed" });
    const first = (await db.reports.get(row.id))!;

    await upsertReport({ ...first, summaryText: "teks baru" });
    const after = (await db.reports.get(row.id))!;
    expect(after.confirmedAt).toBe(first.confirmedAt);
    expect(after.summaryText).toBe("teks baru");
    expect(await db.auditLog.where("action").equals("report.finalize").count()).toBe(1);
  });

  it("laporan lama tanpa status tidak di-backfill confirmedAt saat teksnya diubah", async () => {
    const { sid, s1, s2 } = await seedStudent();
    const legacy = draft(sid, s1, s2, { status: undefined });
    await db.reports.add(legacy);
    await upsertReport({ ...legacy, summaryText: "legacy diedit" });
    expect((await db.reports.get(legacy.id))?.confirmedAt).toBeUndefined();
    expect(await db.auditLog.where("action").equals("report.finalize").count()).toBe(0);
  });

  it("penerbitan paket pertemuan baru memberi confirmedAt dan audit report.finalize", async () => {
    const { sid } = await seedStudent("session_count");
    const issued = await createSessionCountInvoice(sid);
    const report = (await db.reports.get(issued.reportId))!;
    expect(report.confirmedAt).toBeTruthy();
    const audits = await db.auditLog.where("action").equals("report.finalize").toArray();
    expect(audits.some((entry) => entry.entityId === issued.reportId)).toBe(true);
  });
});
