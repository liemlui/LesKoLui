import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../db/db";
import type { Expense, MonthlyReport, Payment, Session, Student } from "../db/types";

/**
 * S1 (audit 2026-12-10) — bukti data besar: 200 murid / 2.000 sesi.
 *
 * Tujuan tes ini BUKAN mengukur performa perangkat, melainkan membuktikan query
 * utama tetap selesai dalam batas yang longgar saat datanya sebesar data tutor
 * nyata. Angka durasi dicetak ke keluaran tes supaya bisa dicatat, bukan
 * dijadikan patokan rilis.
 *
 * Batas yang dipakai: **10.000 ms per query** (longgar; mesin uji ini jauh lebih
 * cepat). Batas waktu tes total 120 detik hanya untuk penyemaian 2.000 baris.
 */
const STUDENT_COUNT = 200;
const SESSION_COUNT = 2_000;
const RATE = 200_000;
const QUERY_BUDGET_MS = 10_000;

/** Tanggal deterministik: 1 Januari 2026 + n hari. */
function dateAt(offsetDays: number): string {
  const date = new Date(Date.UTC(2026, 0, 1));
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function makeStudent(index: number): Student {
  const sessionCount = index % 7 === 0; // ±29 murid memakai paket pertemuan
  return {
    id: `student-${index}`,
    name: `Murid Uji ${String(index).padStart(3, "0")}`,
    level: "IBDP",
    subjects: ["Matematika"],
    parentContact: { phone: `0812000${String(index).padStart(4, "0")}` },
    hourlyRate: RATE,
    billingPolicy: sessionCount ? "session_count" : "monthly",
    billingSessionCount: sessionCount ? 8 : undefined,
    active: index % 20 !== 0 || index === 0, // 190 aktif, 10 historis
    enrolledAt: "2026-01-01",
  };
}

function makeSession(index: number): Session {
  const studentId = `student-${index % STUDENT_COUNT}`;
  // Setiap murid mendapat sepuluh sesi (satu per "putaran"), sehingga statusnya
  // bervariasi: 8 selesai, 1 terjadwal, 1 tidak hadir.
  const round = Math.floor(index / STUDENT_COUNT);
  const status: Session["status"] = round === 8
    ? "SCHEDULED"
    : round === 9
      ? "NO_SHOW"
      : "DONE";
  // Sesi terjadwal diletakkan sesudah 1 Juni 2026 agar query "mendatang" berisi.
  const date = status === "SCHEDULED"
    ? dateAt(200 + (index % 150))
    : dateAt((index % STUDENT_COUNT) + round * 18);
  return {
    id: `session-${index}`,
    studentId,
    date,
    time: "10:00",
    durationHours: round % 2 === 0 ? 1.5 : 2,
    subjects: ["Matematika"],
    shortNote: `Catatan sesi ${index}`,
    status,
    noShowBillable: status === "NO_SHOW" ? true : undefined,
    rateSnapshot: RATE,
    cost: RATE * (round % 2 === 0 ? 1.5 : 2),
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: `${date}T00:00:00.000Z`,
  };
}

async function timed<T>(label: string, run: () => Promise<T>): Promise<T> {
  const started = Date.now();
  const value = await run();
  const elapsed = Date.now() - started;
  console.log(`[large-data] ${label}: ${elapsed} ms`);
  expect(elapsed, `${label} lebih dari ${QUERY_BUDGET_MS} ms`).toBeLessThan(QUERY_BUDGET_MS);
  return value;
}

beforeAll(async () => {
  await Promise.all([
    db.students.clear(), db.sessions.clear(), db.reports.clear(),
    db.payments.clear(), db.expenses.clear(), db.auditLog.clear(),
    db.followUps.clear(), db.settings.clear(),
  ]);

  const seedStarted = Date.now();
  const students = Array.from({ length: STUDENT_COUNT }, (_, index) => makeStudent(index));
  const sessions = Array.from({ length: SESSION_COUNT }, (_, index) => makeSession(index));
  await db.students.bulkAdd(students);
  await db.sessions.bulkAdd(sessions);

  // ±50 laporan + tagihan: cukup untuk membuktikan query keuangan membaca
  // data tersimpan yang saling tertaut, bukan tabel kosong.
  const doneByStudent = new Map<string, string[]>();
  for (const session of sessions) {
    if (session.status !== "DONE") continue;
    const list = doneByStudent.get(session.studentId) ?? [];
    list.push(session.id);
    doneByStudent.set(session.studentId, list);
  }
  const reports: MonthlyReport[] = [];
  const payments: Payment[] = [];
  for (let index = 0; index < 50; index += 1) {
    const studentId = `student-${index}`;
    const ids = (doneByStudent.get(studentId) ?? []).slice(0, 3);
    if (ids.length < 3) continue;
    const report: MonthlyReport = {
      id: `report-${index}`,
      studentId,
      month: "2026-06",
      periodStart: "2026-06-01",
      periodEnd: "2026-06-30",
      status: "confirmed",
      sessionIds: ids,
      templateKey: { themeId: "blue", layoutId: "cards" },
      summaryText: "Ringkasan uji data besar.",
      totalHours: 4.5,
      totalCost: 4.5 * RATE,
      createdAt: "2026-06-30T00:00:00.000Z",
    };
    reports.push(report);
    payments.push({
      id: `payment-${index}`,
      studentId,
      month: "2026-06",
      totalCost: report.totalCost,
      status: index % 2 === 0 ? "PAID" : "UNPAID",
      source: "auto",
      reportId: report.id,
      periodStart: report.periodStart,
      periodEnd: report.periodEnd,
      createdAt: "2026-06-30T00:00:00.000Z",
      dueAt: "2026-07-07",
      paidAt: index % 2 === 0 ? "2026-07-01" : undefined,
    });
  }
  await db.reports.bulkAdd(reports);
  await db.payments.bulkAdd(payments);

  const expenses: Expense[] = Array.from({ length: 100 }, (_, index) => ({
    id: `expense-${index}`,
    date: dateAt(index * 3),
    category: "transport",
    description: `Perjalanan uji ${index}`,
    amount: 25_000,
    createdAt: `${dateAt(index * 3)}T00:00:00.000Z`,
    updatedAt: `${dateAt(index * 3)}T00:00:00.000Z`,
  }));
  await db.expenses.bulkAdd(expenses);

  console.log(
    `[large-data] seed: ${STUDENT_COUNT} murid · ${SESSION_COUNT} sesi · `
    + `${reports.length} laporan · ${payments.length} tagihan · ${expenses.length} pengeluaran `
    + `(${Date.now() - seedStarted} ms)`,
  );

  // Pemanasan: muat modul repo dan buka koneksi Dexie SEBELUM pengukuran, supaya
  // angka pertama tidak tercampur biaya impor/pembukaan (bukan biaya query).
  const repos = await import("../db/repos");
  await Promise.all([
    repos.listStudents(),
    repos.listPayments(),
    repos.listAllReports(),
    repos.listAllUpcomingScheduled("2026-06-01"),
    repos.listBillableSessionsForMonth("2026-06"),
  ]);
}, 120_000);

afterAll(async () => {
  await Promise.all([
    db.students.clear(), db.sessions.clear(), db.reports.clear(),
    db.payments.clear(), db.expenses.clear(),
  ]);
});

describe("S1 — query utama pada 200 murid / 2.000 sesi", () => {
  it("jadwal mendatang selesai dalam batas longgar", { timeout: 120_000 }, async () => {
    const { listAllUpcomingScheduled } = await import("../db/repos");
    const upcoming = await timed("jadwal mendatang (listAllUpcomingScheduled)",
      () => listAllUpcomingScheduled("2026-06-01"));
    expect(upcoming.length).toBeGreaterThan(0);
    expect(upcoming.every((session) => session.status === "SCHEDULED")).toBe(true);
  });

  it("daftar murid selesai dalam batas longgar", { timeout: 120_000 }, async () => {
    const { listStudents } = await import("../db/repos");
    const active = await timed("daftar murid aktif (listStudents(true))", () => listStudents(true));
    expect(active).toHaveLength(191);
    const all = await timed("daftar murid semua (listStudents())", () => listStudents());
    expect(all).toHaveLength(STUDENT_COUNT);
  });

  it("ringkasan keuangan selesai dalam batas longgar", { timeout: 120_000 }, async () => {
    const {
      listPayments, listAllReports, listBillableSessionsForMonth,
      listExpenses, getCashSummary, listSessionCountBillingProgress,
    } = await import("../db/repos");
    const payments = await timed("ringkasan: listPayments", () => listPayments());
    expect(payments).toHaveLength(50);
    const reports = await timed("ringkasan: listAllReports", () => listAllReports());
    expect(reports).toHaveLength(50);
    const monthSessions = await timed(
      "ringkasan: listBillableSessionsForMonth(2026-06)",
      () => listBillableSessionsForMonth("2026-06"),
    );
    expect(monthSessions.length).toBeGreaterThan(0);
    const expenses = await timed(
      "ringkasan: listExpenses(2026-06)",
      () => listExpenses("2026-06"),
    );
    expect(expenses.length).toBeGreaterThan(0);
    const cash = await timed(
      "ringkasan: getCashSummary(4 bulan)",
      () => getCashSummary(["2026-03", "2026-04", "2026-05", "2026-06"]),
    );
    expect(cash).toHaveLength(4);
    const packages = await timed(
      "ringkasan: listSessionCountBillingProgress",
      () => listSessionCountBillingProgress(),
    );
    expect(packages.length).toBeGreaterThan(0);
  });

  it("riwayat sesi satu murid selesai dalam batas longgar", { timeout: 120_000 }, async () => {
    const { listSessionsByStudent } = await import("../db/repos");
    const history = await timed(
      "riwayat sesi satu murid (listSessionsByStudent)",
      () => listSessionsByStudent("student-1"),
    );
    expect(history.length).toBeGreaterThan(0);
    expect(history.every((session) => session.studentId === "student-1")).toBe(true);
  });
});
