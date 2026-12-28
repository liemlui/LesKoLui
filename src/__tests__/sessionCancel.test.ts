import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent } from "../db/repos/studentRepo";
import {
  scheduleSession, scheduleBatch, cancelSession, cancelSessions, cancelSeriesSessions,
  listScheduledBetween, purgeCancelledSessions, countCancelledSessions, markSessionDone,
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

describe("pembatalan sesi seri — baris dihapus sesuai cakupan (D21/D22)", () => {
  async function siapkanSeri(sid: string, seriesId: string, dates: string[]) {
    await scheduleBatch(
      dates.map((date) => ({ studentId: sid, date, time: "15:00", durationHours: 1.5 })),
      seriesId,
    );
    return db.sessions.filter((s) => s.seriesId === seriesId).sortBy("date");
  }

  it("mode future hanya menghapus sesi SCHEDULED seri pada dan sesudah tanggal acuan, dengan satu audit", async () => {
    const sid = await createStudent(makeStudent());
    const rows = await siapkanSeri(sid, "seri-future", ["2026-07-01", "2026-07-08", "2026-07-15"]);
    await siapkanSeri(sid, "seri-lain", ["2026-07-08"]);
    const auditSebelum = await db.auditLog.count();

    await cancelSeriesSessions(
      { id: rows[1].id, seriesId: "seri-future", date: rows[1].date },
      "future",
      "liburan",
    );

    expect(await db.sessions.get(rows[0].id)).toBeDefined();
    expect(await db.sessions.get(rows[1].id)).toBeUndefined();
    expect(await db.sessions.get(rows[2].id)).toBeUndefined();
    expect(await db.sessions.where({ studentId: sid }).count()).toBe(2);
    expect(await countCancelledSessions()).toBe(0);
    const auditBaru = (await db.auditLog.toArray()).filter((a) => a.action === "session.cancel");
    expect(await db.auditLog.count()).toBe(auditSebelum + 1);
    expect(auditBaru).toHaveLength(1);
    expect(auditBaru[0]).toMatchObject({
      action: "session.cancel",
      entityType: "session",
      entityId: "series:seri-future",
    });
    expect(auditBaru[0].details).toContain("2 sesi seri dibatalkan");
    expect(auditBaru[0].details).toContain("liburan");
  });

  it("mode all menghapus seluruh sesi SCHEDULED seri tanpa menyentuh seri lain", async () => {
    const sid = await createStudent(makeStudent());
    const rows = await siapkanSeri(sid, "seri-all", ["2026-08-01", "2026-08-08", "2026-08-15"]);
    const lain = await siapkanSeri(sid, "seri-tetangga", ["2026-08-08"]);
    const auditSebelum = await db.auditLog.count();

    await cancelSeriesSessions(
      { id: rows[1].id, seriesId: "seri-all", date: rows[1].date },
      "all",
      "pindah kota",
    );

    for (const row of rows) expect(await db.sessions.get(row.id)).toBeUndefined();
    expect(await db.sessions.get(lain[0].id)).toBeDefined();
    expect(await countCancelledSessions()).toBe(0);
    const auditBaru = (await db.auditLog.toArray()).filter((a) => a.action === "session.cancel");
    expect(await db.auditLog.count()).toBe(auditSebelum + 1);
    expect(auditBaru).toHaveLength(1);
    expect(auditBaru[0]).toMatchObject({
      action: "session.cancel",
      entityType: "session",
      entityId: "series:seri-all",
    });
    expect(auditBaru[0].details).toContain("3 sesi seri dibatalkan");
    expect(auditBaru[0].details).toContain("pindah kota");
  });

  it("mode this hanya menghapus satu sesi lewat cancelSession", async () => {
    const sid = await createStudent(makeStudent());
    const rows = await siapkanSeri(sid, "seri-this", ["2026-09-01", "2026-09-08", "2026-09-15"]);

    await cancelSeriesSessions(
      { id: rows[1].id, seriesId: "seri-this", date: rows[1].date },
      "this",
      "sakit",
    );

    expect(await db.sessions.get(rows[0].id)).toBeDefined();
    expect(await db.sessions.get(rows[1].id)).toBeUndefined();
    expect(await db.sessions.get(rows[2].id)).toBeDefined();
    expect(await countCancelledSessions()).toBe(0);
    const audit = await db.auditLog.toArray();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: "session.cancel",
      entityType: "session",
      entityId: rows[1].id,
    });
  });

  it.each(["draft", "confirmed"] as const)(
    "menolak seluruh mode future bila salah satu sesi target dirujuk laporan %s, tanpa menghapus apa pun",
    async (status) => {
      const sid = await createStudent(makeStudent());
      const rows = await siapkanSeri(sid, "seri-lapor", ["2026-10-01", "2026-10-08", "2026-10-15"]);
      await db.reports.add({
        id: `r-seri-${status}`, studentId: sid, month: "2026-10", periodStart: "2026-10-01", periodEnd: "2026-10-31",
        sessionIds: [rows[1].id], templateKey: { theme: "t", layout: "l" },
        totalHours: 1.5, totalCost: RATE, status,
        createdAt: "2026-10-08T00:00:00Z", updatedAt: "2026-10-08T00:00:00Z",
      } as never);
      const auditSebelum = await db.auditLog.count();

      await expect(cancelSeriesSessions(
        { id: rows[1].id, seriesId: "seri-lapor", date: rows[1].date },
        "future",
        "liburan",
      )).rejects.toThrow("Sesi sudah masuk laporan. Batalkan laporannya lebih dahulu.");

      for (const row of rows) expect(await db.sessions.get(row.id)).toBeDefined();
      expect(await db.sessions.where({ studentId: sid }).count()).toBe(3);
      expect(await countCancelledSessions()).toBe(0);
      expect(await db.auditLog.count()).toBe(auditSebelum);
    },
  );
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
