import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import {
  scheduleSession, cancelSession, cancelSessions, listScheduledBetween,
  purgeCancelledSessions, countCancelledSessions, markSessionDone,
} from "../db/repos/sessionRepo";
import type { Student } from "../db/types";

/**
 * Kontrak pembatalan sesi — **keputusan pemilik 2026-12-11**.
 *
 * Sebelumnya "Batalkan sesi" menandai baris `CANCELLED`; pemilik memutuskan
 * pembatalan **tidak dicatat** karena jadwal hanyalah rencana dan baris itu
 * hanya menumpuk. Tes ini mengunci: baris hilang, audit tetap ada, sesi yang
 * sudah masuk laporan tidak boleh hilang, dan pembersihan lama tidak menyentuh
 * sesi yang masih dirujuk laporan.
 */

const RATE = 200_000;

function makeStudent(): Omit<Student, "id"> {
  return {
    name: "Siswa Batal",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    active: true,
    enrolledAt: "2026-01-01",
  };
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.auditLog.clear();
});

describe("batalkan sesi — baris dihapus, bukan ditandai CANCELLED", () => {
  it("menghapus baris sesi terjadwal dan menulis jejak audit", async () => {
    const sid = await createStudent(makeStudent());
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-07-01", time: "15:00", durationHours: 1.5 });

    await cancelSession(sessionId, "liburan");

    expect(await db.sessions.get(sessionId)).toBeUndefined();
    expect(await db.sessions.where({ studentId: sid }).count()).toBe(0);
    const audit = await db.auditLog.toArray();
    expect(audit.some((a) => a.action === "session.cancel" && a.entityId === sessionId)).toBe(true);
  });

  it("menolak membatalkan sesi yang sudah selesai", async () => {
    const sid = await createStudent(makeStudent());
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-07-02", time: "15:00", durationHours: 1.5 });
    await markSessionDone(sessionId, { shortNote: "" });
    await expect(cancelSession(sessionId)).rejects.toThrow("Only scheduled");
  });

  it("menolak membatalkan sesi yang sudah masuk laporan (tidak boleh hilang diam-diam)", async () => {
    const sid = await createStudent(makeStudent());
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-07-03", time: "15:00", durationHours: 1.5 });
    await db.reports.add({
      id: "r1", studentId: sid, month: "2026-07", periodStart: "2026-07-01", periodEnd: "2026-07-31",
      sessionIds: [sessionId], templateKey: { theme: "t", layout: "l" },
      totalHours: 1.5, totalCost: RATE, status: "draft",
      createdAt: "2026-07-03T00:00:00Z", updatedAt: "2026-07-03T00:00:00Z",
    } as never);
    await expect(cancelSession(sessionId)).rejects.toThrow("Batalkan laporannya");
    expect(await db.sessions.get(sessionId)).toBeDefined();
  });
});

describe("pembatalan masal", () => {
  it("menghapus beberapa sesi terjadwal sekaligus dan melewati yang bukan SCHEDULED", async () => {
    const sid = await createStudent(makeStudent());
    const a = await scheduleSession({ studentId: sid, date: "2026-08-01", time: "15:00", durationHours: 1.5 });
    const b = await scheduleSession({ studentId: sid, date: "2026-08-02", time: "15:00", durationHours: 1.5 });
    const selesai = await scheduleSession({ studentId: sid, date: "2026-08-03", time: "15:00", durationHours: 1.5 });
    await markSessionDone(selesai, { shortNote: "" });

    const n = await cancelSessions([a, b, selesai, "tidak-ada"]);

    expect(n).toBe(2);
    expect(await db.sessions.get(a)).toBeUndefined();
    expect(await db.sessions.get(b)).toBeUndefined();
    expect(await db.sessions.get(selesai)).toBeDefined();
  });

  it("listScheduledBetween hanya mengembalikan sesi SCHEDULED di rentang", async () => {
    const sid = await createStudent(makeStudent());
    await scheduleSession({ studentId: sid, date: "2026-09-01", time: "15:00", durationHours: 1.5 });
    await scheduleSession({ studentId: sid, date: "2026-09-10", time: "15:00", durationHours: 1.5 });
    await scheduleSession({ studentId: sid, date: "2026-10-01", time: "15:00", durationHours: 1.5 });
    const rows = await listScheduledBetween("2026-09-01", "2026-09-30");
    expect(rows.map((r) => r.date)).toEqual(["2026-09-01", "2026-09-10"]);
  });
});

describe("pembersihan sesi batal lama", () => {
  it("menghapus baris CANCELLED yang tidak dirujuk laporan, dan tidak menyentuh yang dirujuk", async () => {
    const sid = await createStudent(makeStudent());
    await db.sessions.bulkAdd([
      {
        id: "c-lama", studentId: sid, date: "2026-05-01", time: "15:00", durationHours: 1.5,
        subjects: ["Math"], status: "CANCELLED", cost: 0,
        createdAt: "2026-05-01T00:00:00Z", updatedAt: "2026-05-01T00:00:00Z",
      },
      {
        id: "c-dirujuk", studentId: sid, date: "2026-05-02", time: "15:00", durationHours: 1.5,
        subjects: ["Math"], status: "CANCELLED", cost: 0,
        createdAt: "2026-05-02T00:00:00Z", updatedAt: "2026-05-02T00:00:00Z",
      },
    ] as never);
    await db.reports.add({
      id: "r2", studentId: sid, month: "2026-05", periodStart: "2026-05-01", periodEnd: "2026-05-31",
      sessionIds: ["c-dirujuk"], templateKey: { theme: "t", layout: "l" },
      totalHours: 0, totalCost: 0, status: "draft",
      createdAt: "2026-05-03T00:00:00Z", updatedAt: "2026-05-03T00:00:00Z",
    } as never);

    expect(await countCancelledSessions()).toBe(1);
    const n = await purgeCancelledSessions();

    expect(n).toBe(1);
    expect(await db.sessions.get("c-lama")).toBeUndefined();
    expect(await db.sessions.get("c-dirujuk")).toBeDefined();
    expect(await countCancelledSessions()).toBe(0);
  });
});
