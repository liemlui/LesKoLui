import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent, deleteStudent, studentDeleteSummary } from "../db/repos/studentRepo";
import { createSession, scheduleSession } from "../db/repos/sessionRepo";
import type { Student } from "../db/types";

/**
 * Hapus murid — dua temuan audit 2026-12-10:
 *  F2: draf Catat Sesi ikut terhapus tetapi tidak dihitung di ringkasan konfirmasi.
 *  F4: pengeluaran yang tertaut ke murid menjadi yatim setelah murid dihapus.
 */

function makeStudent(): Omit<Student, "id"> {
  return {
    name: "Siswa Hapus",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: 200_000,
    active: true,
    enrolledAt: "2026-01-01",
  };
}

beforeEach(async () => {
  for (const t of [db.students, db.sessions, db.reports, db.payments, db.expenses, db.followUps, db.captureDrafts, db.auditLog]) {
    await t.clear();
  }
});

describe("ringkasan hapus murid", () => {
  it("menghitung draf Catat Sesi yang akan ikut terhapus (F2)", async () => {
    const sid = await createStudent(makeStudent());
    await db.captureDrafts.add({
      draftId: "d1", scopeKey: "sesi-baru", studentId: sid, revision: 1,
      updatedAt: "2026-07-01T00:00:00Z",
    } as never);

    const ringkas = await studentDeleteSummary(sid);
    expect(ringkas.captureDrafts).toBe(1);

    await deleteStudent(sid);
    expect(await db.captureDrafts.count()).toBe(0);
  });
});

describe("pengeluaran setelah murid dihapus", () => {
  it("mempertahankan baris pengeluaran dan hanya melepas tautan murid (F4)", async () => {
    const sid = await createStudent(makeStudent());
    await scheduleSession({ studentId: sid, date: "2026-07-01", time: "15:00", durationHours: 1.5 });
    await db.expenses.add({
      id: "e1", date: "2026-07-01", category: "buku", description: "Buku",
      amount: 50_000, studentId: sid,
      createdAt: "2026-07-01T00:00:00Z", updatedAt: "2026-07-01T00:00:00Z",
    } as never);

    await deleteStudent(sid);

    const sisa = await db.expenses.get("e1");
    expect(sisa).toBeDefined();
    expect(sisa?.amount).toBe(50_000);
    expect(sisa?.studentId).toBeUndefined();
    expect(await db.sessions.count()).toBe(0);
  });
});

describe("ringkasan counts what deleteStudent actually removes", () => {
  it("counts non-DONE sessions and completed follow-ups too (D23)", async () => {
    const sid = await createStudent(makeStudent());
    await createSession({
      studentId: sid, date: "2026-07-01", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    await scheduleSession({ studentId: sid, date: "2026-07-02", time: "15:00", durationHours: 1 });
    await db.followUps.bulkAdd([
      { id: "f1", studentId: sid, type: "continue-topic", text: "A", createdAt: "2026-07-01T00:00:00Z" },
      { id: "f2", studentId: sid, type: "continue-topic", text: "B", createdAt: "2026-07-01T00:00:00Z", completedAt: "2026-07-02T00:00:00Z" },
    ]);

    const ringkas = await studentDeleteSummary(sid);
    expect(ringkas.sessions).toBe(2);
    expect(ringkas.followUps).toBe(2);

    await deleteStudent(sid);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.followUps.count()).toBe(0);
  });
});
