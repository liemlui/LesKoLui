import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import { createStudent, updateStudent } from "../db/repos/studentRepo";
import { createSession, scheduleSession, markSessionDone, updateSession, scheduleBatch, updateSeriesSessions } from "../db/repos/sessionRepo";
import { createSessionCountInvoice } from "../db/repos/paymentRepo";
import { manualSessionCost, type Student } from "../db/types";
import { patchUbahJadwal } from "../screens/home/manageSessionForm";

const RATE = 200_000;

function makeStudent(billingPolicy: Student["billingPolicy"]): Omit<Student, "id"> {
  return {
    name: "Siswa Pricing",
    level: "MYP",
    subjects: ["Math"],
    parentContact: { phone: "0800000000" },
    hourlyRate: RATE,
    billingPolicy,
    billingSessionCount: billingPolicy === "session_count" ? 10 : undefined,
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

describe("per-meeting pricing (session_count)", () => {
  it("charges a flat rate per meeting when recording a session_count session", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1.5,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const s = await db.sessions.get(sessionId);
    expect(s!.cost).toBe(RATE); // flat, not 1.5 × RATE
  });

  it("keeps hourly pricing for monthly students", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const sessionId = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1.5,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const s = await db.sessions.get(sessionId);
    expect(s!.cost).toBe(Math.round(1.5 * RATE));
  });

  it("schedules at a flat rate for session_count students", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-01", durationHours: 1.5 });
    const s = await db.sessions.get(sessionId);
    expect(s!.cost).toBe(RATE);
  });

  it("applies the flat rate when marking a scheduled session done", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-01", durationHours: 1.5 });
    await markSessionDone(sessionId, { shortNote: "ok", durationHours: 2 });
    const s = await db.sessions.get(sessionId);
    expect(s!.status).toBe("DONE");
    expect(s!.cost).toBe(RATE);
  });

  it("applies the flat rate when the duration is edited", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-01", durationHours: 1.5 });
    await updateSession(sessionId, { durationHours: 3 });
    const s = await db.sessions.get(sessionId);
    expect(s!.cost).toBe(RATE);
  });

  it("re-prices existing unbilled sessions when switching to session_count", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const a = await createSession({ studentId: sid, date: "2026-05-20", durationHours: 1.5, subjects: ["Math"], shortNote: "", status: "DONE" });
    const b = await createSession({ studentId: sid, date: "2026-05-21", durationHours: 2, subjects: ["Math"], shortNote: "", status: "DONE" });

    // hourly cost before the switch
    expect((await db.sessions.get(a))!.cost).toBe(Math.round(1.5 * RATE));
    expect((await db.sessions.get(b))!.cost).toBe(Math.round(2 * RATE));

    await updateStudent(
      sid,
      { billingPolicy: "session_count", billingSessionCount: 10 },
      { includeExistingUnbilledInPackage: true },
    );

    expect((await db.sessions.get(a))!.cost).toBe(RATE);
    expect((await db.sessions.get(b))!.cost).toBe(RATE);
  });
});

// ── TASK-10 L1 / D1(c): tarif historis dibekukan ────────────────────────────
// Default = tarif lama tidak tersentuh. Retroaktif hanya lewat jalur eksplisit
// dan selalu meninggalkan jejak audit.
describe("tarif historis beku (D1(c))", () => {
  const NEW_RATE = 250_000;

  it("menyimpan profil murid paket tanpa ubah tarif tidak menyentuh sesi", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1.5,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const before = (await db.sessions.get(sessionId))!;

    await updateStudent(sid, {
      name: "Siswa Pricing", hourlyRate: RATE, billingPolicy: "session_count",
      billingSessionCount: 10, subjects: ["Math"], parentContact: { phone: "0800000000" },
      active: true, level: "MYP", enrolledAt: "2026-01-01",
    });

    const after = (await db.sessions.get(sessionId))!;
    expect(after.rateSnapshot).toBe(before.rateSnapshot);
    expect(after.cost).toBe(before.cost);
    expect(after.updatedAt).toBe(before.updatedAt);
    expect(await db.auditLog.count()).toBe(0);
  });

  it("perubahan tarif tanpa konfirmasi tidak retroaktif untuk murid bulanan maupun paket", async () => {
    const monthly = await createStudent(makeStudent("monthly"));
    const monthlySession = await createSession({
      studentId: monthly, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    await updateStudent(monthly, { hourlyRate: NEW_RATE });
    const afterMonthly = (await db.sessions.get(monthlySession))!;
    expect(afterMonthly.rateSnapshot).toBe(RATE);
    expect(afterMonthly.cost).toBe(Math.round(2 * RATE));

    const packageId = await createStudent(makeStudent("session_count"));
    const packageSession = await createSession({
      studentId: packageId, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    await updateStudent(packageId, { hourlyRate: NEW_RATE });
    const afterPackage = (await db.sessions.get(packageSession))!;
    expect(afterPackage.rateSnapshot).toBe(RATE);
    expect(afterPackage.cost).toBe(RATE);

    expect((await db.students.get(monthly))!.hourlyRate).toBe(NEW_RATE);
    // Sesi BARU memakai tarif terbaru.
    const fresh = await createSession({
      studentId: monthly, date: "2026-06-01", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    expect((await db.sessions.get(fresh))!.cost).toBe(Math.round(2 * NEW_RATE));
    expect(await db.auditLog.count()).toBe(0);
  });
});

describe("repricing eksplisit (D1(c))", () => {
  const NEW_RATE = 250_000;

  it("mengubah sesi lama dan mencatat satu audit per batch", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const a = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1.5,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const b = await createSession({
      studentId: sid, date: "2026-05-21", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });

    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });

    expect((await db.sessions.get(a))!.cost).toBe(Math.round(1.5 * NEW_RATE));
    expect((await db.sessions.get(b))!.cost).toBe(Math.round(2 * NEW_RATE));
    expect((await db.sessions.get(a))!.rateSnapshot).toBe(NEW_RATE);

    const audits = await db.auditLog.toArray();
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ action: "session.reprice", entityType: "student", entityId: sid });
    const details = JSON.parse(audits[0].details ?? "{}");
    expect(details).toMatchObject({
      rateTo: NEW_RATE,
      perSession: false,
      count: 2,
      // Sesi terdampak boleh berangkat dari tarif lama yang berbeda-beda —
      // jangan dicatat seolah semua berawal dari satu tarif.
      rateFromHistogram: { [String(RATE)]: 2 },
    });
    expect(details.sessionIds.sort()).toEqual([a, b].sort());
  });

  it("retroaktif per-pertemuan memakai tarif flat dan melewati sesi ber-costOverride", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const plain = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const overridden = await createSession({
      studentId: sid, date: "2026-05-21", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    await updateSession(overridden, { costOverride: 175_000 });

    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });

    expect((await db.sessions.get(plain))!.cost).toBe(NEW_RATE);
    expect((await db.sessions.get(overridden))!.cost).toBe(175_000);
    expect((await db.sessions.get(overridden))!.costOverride).toBe(175_000);
    // Ambil entri **session.reprice**, bukan entri audit pertama: sejak
    // 2026-10-15 `updateSession` juga menulis jejak `session.update` (butir C5),
    // sehingga urutan entri tidak lagi bisa diandalkan untuk menebak jenisnya.
    const reprice = (await db.auditLog.toArray()).filter((e) => e.action === "session.reprice");
    expect(reprice).toHaveLength(1);
    const details = JSON.parse(reprice[0].details ?? "{}");
    expect(details.count).toBe(1);
    expect(details.sessionIds).toEqual([plain]);
  });

  it("tidak menyentuh sesi yang sudah tercakup tagihan paket", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const a = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const b = await createSession({
      studentId: sid, date: "2026-05-21", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    const free = await createSession({
      studentId: sid, date: "2026-05-22", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    // Kuota 2 pertemuan agar dua sesi tertua membentuk satu paket penuh.
    await updateStudent(sid, { billingSessionCount: 2 });
    await createSessionCountInvoice(sid);

    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });

    expect((await db.sessions.get(a))!.cost).toBe(RATE);
    expect((await db.sessions.get(b))!.cost).toBe(RATE);
    expect((await db.sessions.get(free))!.cost).toBe(NEW_RATE);
    const reprices = (await db.auditLog.toArray()).filter((entry) => entry.action === "session.reprice");
    expect(reprices).toHaveLength(1);
    const details = JSON.parse(reprices[0].details ?? "{}");
    expect(details.sessionIds).toEqual([free]);
    expect(details.perSession).toBe(true);
  });

  it("costOverride 0 berarti otomatis: ikut dihitung ulang saat reprice retroaktif", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const id = await createSession({
      studentId: sid, date: "2026-05-22", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    // Data lama: 0 tersimpan sebagai costOverride (menurut kontrak = otomatis).
    await db.sessions.update(id, { costOverride: 0 });

    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });

    const s = (await db.sessions.get(id))!;
    expect(s.cost).toBe(Math.round(2 * NEW_RATE));
    expect(s.rateSnapshot).toBe(NEW_RATE);
  });

  it("idempoten: menyimpan ulang tarif yang sama tidak menulis apa pun", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const sessionId = await createSession({
      studentId: sid, date: "2026-05-20", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "DONE",
    });
    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });
    const first = (await db.sessions.get(sessionId))!;

    await updateStudent(sid, { hourlyRate: NEW_RATE }, { repriceUnbilledSessions: true });
    const second = (await db.sessions.get(sessionId))!;
    expect(second.updatedAt).toBe(first.updatedAt);
    expect(await db.auditLog.count()).toBe(1);
  });

  /**
   * Keputusan pemilik **2026-10-14** (menguatkan D2): **memperbaiki durasi tidak
   * boleh menghapus nominal manual tutor.**
   *
   * Perilaku lama (W3/W7 di TASK-10 L1) melepas `costOverride` begitu durasi
   * berubah, dengan alasan supaya `cost` dan `costOverride` tidak bertentangan.
   * Alasan itu tetap dihormati — tetapi dicapai dengan cara yang benar: keduanya
   * ditulis **berpasangan pada nilai manual yang sama**, bukan dengan membuang
   * nominal yang sudah disepakati. Tanpa perubahan ini, sesi 2 jam bernominal
   * manual Rp 175.000 yang durasinya dibetulkan menjadi 3 jam berubah sendiri
   * menjadi Rp 750.000 — dan angka itu yang dibaca tagihan.
   */
  it("edit durasi mempertahankan nominal manual — sama untuk edit tunggal dan seri", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    await scheduleBatch([
      { studentId: sid, date: "2026-07-07", time: "15:00", durationHours: 1.5 },
      { studentId: sid, date: "2026-07-14", time: "15:00", durationHours: 1.5 },
    ], "seri-1");
    const rows = (await db.sessions.where({ studentId: sid }).toArray()).sort((a, b) => a.date.localeCompare(b.date));
    expect(rows).toHaveLength(2);

    // Edit tunggal: override bertahan, dan `cost` ditulis berpasangan dengannya.
    await updateSession(rows[0].id, { costOverride: 175_000 });
    await updateSession(rows[0].id, { durationHours: 2 });
    const single = (await db.sessions.get(rows[0].id))!;
    expect(single.durationHours).toBe(2);
    expect(single.costOverride).toBe(175_000);
    expect(single.cost).toBe(175_000);

    // Edit seri: perilaku yang sama.
    await updateSession(rows[1].id, { costOverride: 180_000 });
    await updateSeriesSessions({ id: rows[1].id, seriesId: "seri-1", date: rows[1].date }, { durationHours: 3 }, "all");
    const series = (await db.sessions.get(rows[1].id))!;
    expect(series.durationHours).toBe(3);
    expect(series.costOverride).toBe(180_000);
    expect(series.cost).toBe(180_000);
  });

  /**
   * Sisi sebaliknya dari keputusan yang sama: yang dilepas hanya sesi yang
   * memang **tidak** punya nominal manual. Tanpa penjaga ini, perbaikan di atas
   * bisa berkembang menjadi "durasi tidak pernah lagi menghitung ulang".
   */
  it("tanpa nominal manual, edit durasi tetap menghitung ulang dari tarif", async () => {
    const sid = await createStudent(makeStudent("monthly"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-07-21", time: "15:00", durationHours: 1.5 });

    await updateSession(sessionId, { durationHours: 3 });

    const s = (await db.sessions.get(sessionId))!;
    expect(s.durationHours).toBe(3);
    expect(s.costOverride).toBeUndefined();
    expect(s.cost).toBe(Math.round(3 * RATE));
  });
});

/**
 * Perbaikan 2026-10-05 (temuan penyelidikan alur Beranda).
 *
 * Kontrak yang dijaga: **memindahkan sesi ke murid lain atau menggeser jamnya tidak
 * boleh menghapus nominal manual tutor.** Patch itu persis yang dikirim sheet
 * "Kelola sesi" lewat `patchUbahJadwal()` — tanpa `durationHours` selama durasinya
 * tidak berubah.
 *
 * Sengaja **tidak** ada tes yang mengunci kebalikannya ("mengirim durasi yang sama
 * tetap menghapus override"), karena tes seperti itu akan gagal begitu repo ini
 * membaik — pelajaran yang sudah tercatat di `topicCoverage.test.ts`.
 */
describe("ubah jadwal tanpa menyentuh nominal", () => {
  it("ganti murid + geser jam tanpa mengirim durasi mempertahankan nominal manual", async () => {
    const muridA = await createStudent(makeStudent("monthly"));
    const muridB = await createStudent({ ...makeStudent("monthly"), name: "Siswa Pindahan" });
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await updateSession(sid, { costOverride: 175_000 });

    await updateSession(sid, { studentId: muridB, time: "15:00" });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridB);
    expect(s.time).toBe("15:00");
    expect(s.costOverride).toBe(175_000);
    expect(s.cost).toBe(175_000);
  });

  /**
   * Keputusan pemilik **D2**: "Nominal manual yang pernah diisi tutor adalah
   * koreksi yang disadari dan tidak boleh tertimpa oleh perhitungan otomatis."
   *
   * Jalur yang dulu bocor: menutup sesi terjadwal (`markSessionDone`) menulis
   * `cost: sessionCost(rateSnapshot, …)` **tanpa melihat `costOverride`**,
   * sehingga nominal manual yang diisi tutor dari panel Kelola sesi hilang tepat
   * saat sesinya dicatat — momen ketika angkanya mulai dipakai untuk menagih.
   *
   * Dua tes di bawah sengaja memakai murid **per pertemuan** (tarif flat) supaya
   * nominal manual dan hitungan otomatisnya tidak mungkin kebetulan sama:
   * dengan murid per jam, override 175.000 bisa sama dengan 1 jam × tarif, dan
   * tes yang lulus karena kebetulan angka tidak membuktikan apa pun.
   */
  it("menutup sesi terjadwal TIDAK menghapus nominal manual tutor (D2)", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-01", durationHours: 1.5 });
    // Nominal manual diisi lebih dulu, persis seperti alur panel "Kelola sesi".
    await updateSession(sessionId, { costOverride: 175_000 });

    await markSessionDone(sessionId, { shortNote: "ok", durationHours: 2 });

    const s = (await db.sessions.get(sessionId))!;
    expect(s.status).toBe("DONE");
    expect(s.costOverride).toBe(175_000);
    expect(s.cost).toBe(175_000);
  });

  it("nominal manual bertahan juga saat durasinya tidak dikirim ke markSessionDone", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-02", durationHours: 1.5 });
    await updateSession(sessionId, { costOverride: 210_000 });

    await markSessionDone(sessionId, { shortNote: "tanpa durasi" });

    const s = (await db.sessions.get(sessionId))!;
    expect(s.costOverride).toBe(210_000);
    expect(s.cost).toBe(210_000);
  });

  it("tanpa nominal manual, menutup sesi tetap menghitung dari tarif (tidak ikut berubah)", async () => {
    const sid = await createStudent(makeStudent("session_count"));
    const sessionId = await scheduleSession({ studentId: sid, date: "2026-06-03", durationHours: 1.5 });

    await markSessionDone(sessionId, { shortNote: "ok", durationHours: 2 });

    const s = (await db.sessions.get(sessionId))!;
    expect(s.costOverride).toBeUndefined();
    expect(s.cost).toBe(RATE);
  });
});

/**
 * Memindahkan sesi ke murid lain memindahkan tagihannya, jadi tarifnya ikut pindah
 * (keputusan pemilik 2026-10-05). `rateSnapshot` yang menentukan angka akhir karena
 * `markSessionDone` menghitung ulang `cost` dari snapshot itu.
 */
describe("ganti murid → nominal memakai tarif murid baru", () => {
  const RATE_B = 300_000;

  async function duaMurid() {
    const muridA = await createStudent(makeStudent("monthly"));
    const muridB = await createStudent({ ...makeStudent("monthly"), name: "Murid Baru", hourlyRate: RATE_B });
    return { muridA, muridB };
  }

  it("nominal dihitung ulang dari tarif murid baru", async () => {
    const { muridA, muridB } = await duaMurid();
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    expect((await db.sessions.get(sid))!.cost).toBe(2 * RATE);

    await updateSession(sid, { studentId: muridB });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridB);
    expect(s.rateSnapshot).toBe(RATE_B);
    expect(s.cost).toBe(2 * RATE_B);
  });

  it("pemilik baru ber-paket per pertemuan memakai tarif flat, bukan tarif × durasi", async () => {
    const { muridA } = await duaMurid();
    const muridPaket = await createStudent({
      ...makeStudent("session_count"), name: "Murid Paket", hourlyRate: RATE_B, billingSessionCount: 4,
    });
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });

    await updateSession(sid, { studentId: muridPaket });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridPaket);
    expect(s.rateSnapshot).toBe(RATE_B);
    expect(s.cost).toBe(RATE_B); // flat per pertemuan, bukan 2 × RATE_B
  });

  it("nominal manual tidak dihitung ulang, tetapi tarif dasarnya ikut pemilik baru", async () => {
    const { muridA, muridB } = await duaMurid();
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await updateSession(sid, { costOverride: 175_000 });

    await updateSession(sid, { studentId: muridB });

    const s = (await db.sessions.get(sid))!;
    expect(s.cost).toBe(175_000);
    expect(s.costOverride).toBe(175_000);
    expect(s.rateSnapshot).toBe(RATE_B);
  });

  it("mode seri menulis tarif baru ke seluruh sesi SCHEDULED yang tercakup", async () => {
    const { muridA, muridB } = await duaMurid();
    const pertama = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    const kedua = await createSession({
      studentId: muridA, date: "2026-05-27", durationHours: 1,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await db.sessions.update(pertama, { seriesId: "seri-harga" });
    await db.sessions.update(kedua, { seriesId: "seri-harga" });

    await updateSeriesSessions({ id: pertama, seriesId: "seri-harga", date: "2026-05-20" }, { studentId: muridB }, "all");

    for (const id of [pertama, kedua]) {
      const s = (await db.sessions.get(id))!;
      expect(s.studentId).toBe(muridB);
      expect(s.rateSnapshot).toBe(RATE_B);
      expect(s.cost).toBe(RATE_B);
    }
  });
});

/**
 * Regresi laporan pemilik 2026-11-06: sesi berpindah murid, tetapi nominalnya
 * masih memakai angka murid lama. Penyebabnya `null` (yang berarti otomatis)
 * dibedakan dari `undefined`, sehingga cabang "pertahankan nominal manual"
 * terpilih tanpa ada nominal manual.
 */
describe("pindah murid — null/0 berarti otomatis, bukan nominal manual", () => {
  const RATE_B = 300_000;

  async function duaMurid() {
    const muridA = await createStudent(makeStudent("monthly"));
    const muridB = await createStudent({ ...makeStudent("monthly"), name: "Murid Baru", hourlyRate: RATE_B });
    return { muridA, muridB };
  }

  it("manualSessionCost hanya menerima nominal positif dan finite", () => {
    expect(manualSessionCost({ costOverride: 175_000 })).toBe(175_000);
    expect(manualSessionCost({ costOverride: null })).toBeUndefined();
    expect(manualSessionCost({ costOverride: undefined })).toBeUndefined();
    expect(manualSessionCost({ costOverride: 0 })).toBeUndefined();
    expect(manualSessionCost({ costOverride: Number.NaN })).toBeUndefined();
    expect(manualSessionCost({ costOverride: Number.POSITIVE_INFINITY })).toBeUndefined();
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["nol", 0],
  ] as const)("override %s tidak mempertahankan biaya murid lama", async (_label, override) => {
    const { muridA, muridB } = await duaMurid();
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await db.sessions.update(sid, { costOverride: override });

    await updateSession(sid, { studentId: muridB });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridB);
    expect(s.rateSnapshot).toBe(RATE_B);
    expect(s.cost).toBe(2 * RATE_B);
    expect(s.costOverride).toBeUndefined();
  });

  it("pilihan eksplisit tarif baru melepas nominal manual positif", async () => {
    const { muridA, muridB } = await duaMurid();
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await updateSession(sid, { costOverride: 175_000 });

    await updateSession(sid, { studentId: muridB, costOverride: null });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridB);
    expect(s.rateSnapshot).toBe(RATE_B);
    expect(s.cost).toBe(2 * RATE_B);
    expect(s.costOverride).toBeUndefined();
  });

  it("setelah pindah, menutup sesi memakai tarif murid baru", async () => {
    const { muridA, muridB } = await duaMurid();
    const sid = await createSession({
      studentId: muridA, date: "2026-05-20", durationHours: 2,
      subjects: ["Math"], shortNote: "", status: "SCHEDULED",
    });
    await db.sessions.update(sid, { costOverride: null });

    await updateSession(sid, { studentId: muridB });
    await markSessionDone(sid, { shortNote: "selesai" });

    const s = (await db.sessions.get(sid))!;
    expect(s.studentId).toBe(muridB);
    expect(s.rateSnapshot).toBe(RATE_B);
    expect(s.cost).toBe(2 * RATE_B);
  });

  it("seri: pilihan tarif baru melepas nominal manual pada semua sesi", async () => {
    const { muridA, muridB } = await duaMurid();
    const ids: string[] = [];
    for (const date of ["2026-05-20", "2026-05-27"]) {
      const id = await createSession({
        studentId: muridA, date, durationHours: 1,
        subjects: ["Math"], shortNote: "", status: "SCHEDULED",
      });
      await db.sessions.update(id, { seriesId: "seri-nominal", costOverride: 175_000, cost: 175_000 });
      ids.push(id);
    }

    await updateSeriesSessions(
      { id: ids[0], seriesId: "seri-nominal", date: "2026-05-20" },
      { studentId: muridB, costOverride: null },
      "all",
    );

    for (const id of ids) {
      const s = (await db.sessions.get(id))!;
      expect(s.studentId).toBe(muridB);
      expect(s.rateSnapshot).toBe(RATE_B);
      expect(s.cost).toBe(RATE_B);
      expect(s.costOverride).toBeUndefined();
    }
  });

  it("seri: pilihan pertahankan tidak menyentuh nominal manual", async () => {
    const { muridA, muridB } = await duaMurid();
    const ids: string[] = [];
    for (const date of ["2026-05-20", "2026-05-27"]) {
      const id = await createSession({
        studentId: muridA, date, durationHours: 1,
        subjects: ["Math"], shortNote: "", status: "SCHEDULED",
      });
      await db.sessions.update(id, { seriesId: "seri-manual", costOverride: 175_000, cost: 175_000 });
      ids.push(id);
    }

    await updateSeriesSessions(
      { id: ids[0], seriesId: "seri-manual", date: "2026-05-20" },
      { studentId: muridB },
      "all",
    );

    for (const id of ids) {
      const s = (await db.sessions.get(id))!;
      expect(s.studentId).toBe(muridB);
      expect(s.rateSnapshot).toBe(RATE_B);
      expect(s.cost).toBe(175_000);
      expect(s.costOverride).toBe(175_000);
    }
  });

  /**
   * Simulasi 45-A (laporan pemilik 2026-12-11, ditindaklanjuti 2026-12-15).
   *
   * Kejadian: jadwal Marcia (Rp200.000/jam) dipindah lewat dropdown murid ke
   * Sofia (Rp300.000/jam) pada sesi terjadwal 2 jam, bagian seri berulang,
   * memilih cakupan "Sesi ini", tanpa nominal manual. Sesi lalu berjalan dan
   * dicatat biasa. Simulasi memakai jalur UI yang sama (`patchUbahJadwal` →
   * `updateSeriesSessions` → `markSessionDone`) dan memeriksa nominal sesi
   * yang sudah selesai, bukan hanya baris jadwal.
   */
  it("simulasi insiden 45-A: pindah sesi seri 'Sesi ini' lalu dicatat memakai tarif murid baru", async () => {
    const lama = await createStudent({ ...makeStudent("monthly"), name: "Marcia" });
    const baru = await createStudent({ ...makeStudent("monthly"), name: "Sofia", hourlyRate: RATE_B });
    const seriesId = "simulasi-45a-seri";
    await scheduleBatch([
      { studentId: lama, date: "2026-06-10", time: "16:00", durationHours: 2 },
      { studentId: lama, date: "2026-06-17", time: "16:00", durationHours: 2 },
    ], seriesId);
    const semua = (await db.sessions.toArray()).filter((s) => s.seriesId === seriesId).sort((a, b) => a.date.localeCompare(b.date));
    const target = semua[0];
    const saudara = semua[1];
    expect(target.studentId).toBe(lama);
    expect(target.rateSnapshot).toBe(RATE);
    expect(target.cost).toBe(400_000);
    expect(target.costOverride).toBeUndefined();

    const patch = patchUbahJadwal(target, {
      muridId: baru,
      tanggal: target.date,
      jam: target.time ?? "16:00",
      durasi: 2,
      cakupan: "this",
      kebijakanNominal: "tarif-baru",
    }, target.date);
    expect(patch).toMatchObject({ studentId: baru, costOverride: null });
    await updateSeriesSessions({ id: target.id, seriesId, date: target.date }, patch, "this");

    const setelahPindah = (await db.sessions.get(target.id))!;
    expect(setelahPindah.studentId).toBe(baru);
    expect(setelahPindah.rateSnapshot).toBe(RATE_B);
    expect(setelahPindah.cost).toBe(600_000);
    expect(setelahPindah.costOverride).toBeUndefined();

    await markSessionDone(target.id, { shortNote: "Les berjalan seperti biasa", durationHours: 2 });
    const selesai = (await db.sessions.get(target.id))!;
    expect(selesai.status).toBe("DONE");
    expect(selesai.studentId).toBe(baru);
    expect(selesai.rateSnapshot).toBe(RATE_B);
    expect(selesai.cost).toBe(600_000);
    expect(selesai.costOverride).toBeUndefined();

    const saudaraSetelah = (await db.sessions.get(saudara.id))!;
    expect(saudaraSetelah.studentId).toBe(lama);
    expect(saudaraSetelah.status).toBe("SCHEDULED");
    expect(saudaraSetelah.rateSnapshot).toBe(RATE);
    expect(saudaraSetelah.cost).toBe(400_000);
  });
});
