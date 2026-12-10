import { describe, expect, it } from "vitest";
import { db } from "../db/db";

/**
 * Migrasi basis data versi lama → versi sekarang (temuan audit 2026-12-10 F3/D2).
 *
 * Sebelum tes ini tidak ada satu pun tes yang membuka DB berskema lama lalu
 * menaikkannya. Yang diuji di sini adalah jalur nyata Dexie: DB dibuat pada
 * skema **v3** (IDB version 30 — Dexie menyimpan versi × 10), diisi baris
 * bentuk lama, lalu `db.open()` menaikkannya ke versi sekarang.
 *
 * Yang dibuktikan: tidak ada baris hilang, `sessions.subject` menjadi
 * `subjects[]`, laporan lama mendapat periode, dan tagihan lama mendapat `dueAt`.
 */

type RawDb = IDBDatabase;

function openRaw(version: number, buat: (db: RawDb) => void): Promise<RawDb> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("jurnalles", version);
    req.onupgradeneeded = () => buat(req.result);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db: RawDb, store: string, isi: (s: IDBObjectStore) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    isi(t.objectStore(store));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

describe("migrasi IndexedDB v3 → v16", () => {
  it("tidak menghilangkan baris dan membetulkan bentuk data lama", async () => {
    db.close();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("jurnalles");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });

    // Skema v3 seperti yang pernah dipakai aplikasi (lihat riwayat db.ts).
    const raw = await openRaw(30, (d) => {
      d.createObjectStore("students", { keyPath: "id" }).createIndex("name", "name");
      const s = d.createObjectStore("sessions", { keyPath: "id" });
      s.createIndex("studentId", "studentId");
      s.createIndex("date", "date");
      s.createIndex("status", "status");
      s.createIndex("createdAt", "createdAt");
      s.createIndex("[studentId+date]", ["studentId", "date"]);
      const r = d.createObjectStore("reports", { keyPath: "id" });
      r.createIndex("studentId", "studentId");
      r.createIndex("month", "month");
      r.createIndex("[studentId+month]", ["studentId", "month"]);
      const p = d.createObjectStore("payments", { keyPath: "id" });
      p.createIndex("studentId", "studentId");
      p.createIndex("[studentId+month]", ["studentId", "month"]);
      p.createIndex("status", "status");
      d.createObjectStore("settings", { keyPath: "id" });
    });

    await tx(raw, "students", (s) => {
      s.put({ id: "s-lama", name: "Murid Lama", level: "MYP", subjects: ["Math"], hourlyRate: 100000, active: true, enrolledAt: "2026-01-01" });
    });
    await tx(raw, "sessions", (s) => {
      s.put({
        id: "sesi-lama", studentId: "s-lama", date: "2026-07-10", status: "DONE",
        subject: "Math", durationHours: 1.5, cost: 150000,
        createdAt: "2026-07-10T08:00:00Z", updatedAt: "2026-07-10T08:00:00Z",
      });
    });
    await tx(raw, "reports", (r) => {
      r.put({
        id: "lap-lama", studentId: "s-lama", month: "2026-07", sessionIds: ["sesi-lama"],
        templateKey: { theme: "t", layout: "l" }, totalHours: 1.5, totalCost: 150000,
        createdAt: "2026-07-31T00:00:00Z", updatedAt: "2026-07-31T00:00:00Z",
      });
    });
    await tx(raw, "payments", (p) => {
      p.put({
        id: "bayar-lama", studentId: "s-lama", month: "2026-07", status: "UNPAID",
        totalCost: 150000, createdAt: "2026-07-31T00:00:00Z", updatedAt: "2026-07-31T00:00:00Z",
      });
    });
    raw.close();

    // Inilah jalur yang tidak pernah diuji: buka dengan JurnalDB versi sekarang.
    await db.open();

    expect(await db.students.count()).toBe(1);
    expect(await db.sessions.count()).toBe(1);
    expect(await db.reports.count()).toBe(1);
    expect(await db.payments.count()).toBe(1);

    const sesi = await db.sessions.get("sesi-lama");
    expect(sesi?.subjects).toEqual(["Math"]);
    expect((sesi as unknown as { subject?: string }).subject).toBeUndefined();

    const laporan = await db.reports.get("lap-lama");
    expect(laporan?.periodStart).toBe("2026-07-01");
    expect(laporan?.periodEnd).toBe("2026-07-31");

    const bayar = await db.payments.get("bayar-lama");
    expect(bayar?.dueAt).toBeTruthy();

    db.close();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("jurnalles");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
    await db.open();
  });
});
