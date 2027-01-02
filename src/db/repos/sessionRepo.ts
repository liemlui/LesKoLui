// ── Sessions Repository ────────────────────────────────────────────
// CRUD sessions, scheduling, conflicts, photo maintenance, streak.

import { db } from "../db";
import type { CaptureDraft, Payment, Session, Student } from "../types";
import {
  MIN_DURATION, MAX_DURATION, DURATION_STEP, reportStatus, billingPolicyOf, manualSessionCost,
} from "../types";
import { timestamp, nowTimeWIB, subtractHoursFromTime, monthRange, timeToMin } from "./helpers";
import { todayWIB } from "../../lib/format";
import { logAudit } from "./auditRepo";

// ── Photo maintenance ──────────────────────────────────────────────

export async function countSessionPhotos(beforeDate?: string): Promise<number> {
  let n = 0;
  await db.sessions.each((s) => {
    if (s.photo && (!beforeDate || s.date < beforeDate)) n++;
  });
  return n;
}

export interface PhotoPruneResult {
  /** Jumlah foto yang benar-benar dihapus. */
  pruned: number;
  /** Foto yang dilewati karena sesinya dirujuk laporan final. */
  skippedFinalReport: number;
}

async function finalReportSessionIds(): Promise<Set<string>> {
  const reports = await db.reports.toArray();
  return new Set(
    reports
      .filter((report) => reportStatus(report) === "confirmed")
      .flatMap((report) => report.sessionIds),
  );
}

export async function pruneSessionPhotosBefore(beforeDate: string): Promise<PhotoPruneResult> {
  let pruned = 0;
  let skippedFinalReport = 0;
  await db.transaction("rw", db.sessions, db.reports, async () => {
    const finalIds = await finalReportSessionIds();
    const rows = await db.sessions.where("date").below(beforeDate).toArray();
    for (const session of rows) {
      if (!session.photo) continue;
      if (finalIds.has(session.id)) { skippedFinalReport++; continue; }
      await db.sessions.where("id").equals(session.id).modify((row) => {
        delete row.photo;
        row.updatedAt = timestamp();
      });
      pruned++;
    }
  });
  if (pruned > 0 || skippedFinalReport > 0) {
    await logAudit(
      "photos.prune",
      "data",
      undefined,
      `${pruned} foto sesi < ${beforeDate} dihapus`
        + (skippedFinalReport > 0
          ? ` · ${skippedFinalReport} dilewati karena sesinya ada di laporan final`
          : ""),
    );
  }
  return { pruned, skippedFinalReport };
}

export interface PhotoShrinkResult {
  /** Jumlah foto yang berhasil diperkecil dan ditimpa. */
  shrunk: number;
  /** Foto yang dilewati karena gagal dibaca atau hasilnya tidak lebih kecil. */
  skipped: number;
  /** Foto yang dilewati karena sesinya dirujuk laporan final. */
  skippedFinalReport: number;
  /** Perkiraan byte yang dihemat (selisih ukuran sebelum − sesudah). */
  savedBytes: number;
}

/**
 * Perkecil foto sesi lama TANPA menghapusnya (perawatan penyimpanan otomatis).
 *
 * Foto sesi sebelum `beforeDate` (default: 12 bulan) diturunkan resolusinya
 * memakai `shrinkPhotoBlob`. Sesi & narasinya tidak disentuh; bila satu foto
 * gagal diproses, foto itu dibiarkan apa adanya. Bila Blob baru tidak lebih
 * kecil, foto lama dipertahankan sehingga perawatan ini tidak pernah membuat
 * data memburuk. Hasilnya dicatat sebagai `photos.shrink` di Riwayat Aktivitas.
 */
export async function shrinkSessionPhotosBefore(
  beforeDate: string,
  shrink: (blob: Blob) => Promise<Blob | undefined>,
): Promise<PhotoShrinkResult> {
  const result: PhotoShrinkResult = { shrunk: 0, skipped: 0, skippedFinalReport: 0, savedBytes: 0 };
  const finalIds = await finalReportSessionIds();
  const candidates = await db.sessions.where("date").below(beforeDate).toArray();

  for (const session of candidates) {
    if (!session.photo) continue;
    if (finalIds.has(session.id)) { result.skippedFinalReport++; continue; }
    const shrunken = await shrink(session.photo);
    if (!shrunken) { result.skipped++; continue; }
    const saved = session.photo.size - shrunken.size;
    if (saved <= 0) { result.skipped++; continue; }
    await db.sessions.update(session.id, { photo: shrunken, updatedAt: timestamp() });
    result.shrunk++;
    result.savedBytes += saved;
  }

  if (result.shrunk > 0 || result.skippedFinalReport > 0) {
    const kb = Math.round(result.savedBytes / 1024);
    await logAudit(
      "photos.shrink",
      "data",
      undefined,
      `${result.shrunk} foto sesi < ${beforeDate} diperkecil (hemat ±${kb} KB)`
        + (result.skippedFinalReport > 0
          ? ` · ${result.skippedFinalReport} dilewati karena sesinya ada di laporan final`
          : ""),
    );
  }
  return result;
}

/** Tanggal "YYYY-MM-DD" untuk `months` bulan sebelum hari ini (kalender lokal). */
export function photoMaintenanceCutoff(months = 12, from = new Date()): string {
  const d = new Date(from.getTime());
  d.setMonth(d.getMonth() - months);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ── Session CRUD ───────────────────────────────────────────────────

// ── Pricing ─────────────────────────────────────────────────────────
// Per-meeting billing (session_count) charges a flat rate per meeting;
// everyone else charges by duration (rate × hours). Satu-satunya rumus harga
// sesi — dipakai juga oleh `studentRepo` saat repricing eksplisit (TASK-10 L1).
export function sessionCost(rate: number, durationHours: number, perSession: boolean): number {
  return perSession ? Math.round(rate) : Math.round(durationHours * rate);
}

/**
 * Satu-satunya validasi rentang durasi. Batas atas (S5) menjaga salah ketik
 * seperti 24 jam tidak pernah tersimpan; pesannya menyebut batasnya.
 */
function assertDurationWithinBounds(hours: number): void {
  if (hours < MIN_DURATION) throw new Error(`Duration must be >= ${MIN_DURATION} hours`);
  if (hours > MAX_DURATION) throw new Error(`Durasi sesi maksimal ${MAX_DURATION} jam`);
  if (hours % DURATION_STEP !== 0) throw new Error(`Duration must be multiple of ${DURATION_STEP}`);
}

async function isPerSessionStudent(studentId: string): Promise<boolean> {
  const student = await db.students.get(studentId);
  return student != null && billingPolicyOf(student) === "session_count";
}

export async function createSession(
  input: Omit<Session, "id" | "rateSnapshot" | "cost" | "createdAt" | "updatedAt">
): Promise<string> {
  const student = await db.students.get(input.studentId);
  if (!student) throw new Error("Student not found");

  assertDurationWithinBounds(input.durationHours);

  const id = crypto.randomUUID();
  const now = timestamp();
  const rateSnapshot = student.hourlyRate;
  const cost = sessionCost(rateSnapshot, input.durationHours, billingPolicyOf(student) === "session_count");

  const tout = input.status === "DONE" ? nowTimeWIB() : undefined;
  const tin  = tout ? subtractHoursFromTime(tout, input.durationHours) : undefined;

  const session: Session = {
    ...input,
    id,
    rateSnapshot,
    cost,
    timeIn:  input.timeIn  ?? tin,
    timeOut: input.timeOut ?? tout,
    createdAt: now,
    updatedAt: now,
  };
  await db.sessions.add(session);
  return id;
}

type DraftCloseout = NonNullable<CaptureDraft["form"]["closeout"]>;

async function saveCloseoutDraft(
  draft: CaptureDraft,
  session: DraftCloseout["session"],
  followUps: DraftCloseout["followUps"],
): Promise<void> {
  const current = await db.captureDrafts.get(draft.draftId);
  if (!current || current.revision !== draft.revision) {
    throw new Error("Draf berubah sebelum sesi disimpan. Muat ulang draf terbaru.");
  }
  await db.captureDrafts.put({
    ...draft,
    revision: draft.revision + 1,
    updatedAt: timestamp(),
    phase: "closeout",
    savedSessionId: session.id,
    form: {
      ...draft.form,
      closeout: { session, followUps, followUpText: "" },
    },
  });
}

export async function createSessionWithCloseoutDraft(
  input: Omit<Session, "id" | "rateSnapshot" | "cost" | "createdAt" | "updatedAt">,
  draft: CaptureDraft,
  followUps: DraftCloseout["followUps"],
): Promise<{ id: string; session: DraftCloseout["session"] }> {
  return db.transaction("rw", db.students, db.sessions, db.captureDrafts, async () => {
    const id = await createSession(input);
    const session = {
      id,
      date: input.date,
      subjects: input.subjects,
      durationHours: input.durationHours,
      shortNote: input.shortNote,
      topic: input.topic,
      topicUnit: input.topicUnit,
    };
    await saveCloseoutDraft(draft, session, followUps);
    return { id, session };
  });
}

export async function markSessionDone(
  id: string,
  data: {
    subjects?: string[];
    photo?: Blob;
    shortNote: string;
    mood?: string;
    topic?: string;
    /** Bab katalog untuk topik di atas (audit P1 #9). */
    topicUnit?: string;
    needsWork?: string;
    predictedGrade?: string;
    situasiNote?: string;
    engagement?: Session["engagement"];
    behaviorTags?: string[];
    responseTag?: string;
    signature?: Blob;
    durationHours?: number;
  }
): Promise<void> {
  const session = await db.sessions.get(id);
  if (!session) throw new Error("Session not found");
  if (session.status !== "SCHEDULED") {
    throw new Error("Hanya sesi terjadwal yang bisa dicatat selesai");
  }
  // Penjaga yang sama dengan `updateSession`/`deleteSession`: sesi yang sudah
  // masuk laporan final tidak boleh berubah lewat jalur mana pun (D6).
  const claimedByFinal = await db.reports
    .filter((report) => reportStatus(report) === "confirmed" && (report.sessionIds ?? []).includes(id))
    .first();
  if (claimedByFinal) {
    throw new Error(
      "Sesi ini sudah masuk laporan final. Batalkan tagihannya lalu buka kunci laporan bila perlu diperbaiki.",
    );
  }
  if (data.durationHours !== undefined) {
    assertDurationWithinBounds(data.durationHours);
  }
  const duration = data.durationHours ?? session.durationHours;
  const perSession = await isPerSessionStudent(session.studentId);
  const tout = nowTimeWIB();
  const tin  = subtractHoursFromTime(tout, duration);
  // ── Keputusan pemilik D2: nominal manual tidak boleh tertimpa otomatis ─────
  //
  // `costOverride` adalah koreksi yang **disadari** tutor (mis. sesi dipotong,
  // tarif khusus, atau tambahan biaya). Sebelum ini baris `cost` di bawah selalu
  // menulis hasil hitungan dari `rateSnapshot`, sehingga nominal manual yang
  // diisi dari panel "Kelola sesi" hilang **tepat saat sesinya dicatat** — momen
  // ketika angkanya mulai dipakai untuk menagih. Bug-nya tidak terlihat dari
  // antarmuka: `costOverride` tetap tersimpan, hanya `cost` yang berbeda, dan
  // yang dibaca tagihan adalah `cost`.
  //
  // Urutannya mengikat: nominal manual diperiksa **sebelum** hitungan otomatis.
  // Perilaku lama untuk sesi tanpa nominal manual tidak berubah sama sekali.
  const manual = manualSessionCost(session);
  const cost = manual !== undefined
    ? manual
    : sessionCost(session.rateSnapshot, duration, perSession);
  await db.sessions.update(id, {
    ...data,
    durationHours: duration,
    cost,
    timeIn:  session.timeIn  ?? tin,
    timeOut: session.timeOut ?? tout,
    status: "DONE",
    updatedAt: timestamp(),
  });
}

export async function markSessionDoneWithCloseoutDraft(
  id: string,
  data: Parameters<typeof markSessionDone>[1],
  draft: CaptureDraft,
  followUps: DraftCloseout["followUps"],
): Promise<{ id: string; session: DraftCloseout["session"] }> {
  // `reports` wajib ikut: `markSessionDone` membaca laporan final di dalam
  // transaksi (penjaga D6). Tanpa ini Dexie melempar NotFoundError
  // "objectStore ... was not found" dan simpan sesi terjadwal selalu gagal.
  return db.transaction("rw", db.students, db.sessions, db.reports, db.captureDrafts, async () => {
    await markSessionDone(id, data);
    const saved = await db.sessions.get(id);
    if (!saved) throw new Error("Sesi tidak ditemukan setelah disimpan.");
    const session = {
      id,
      date: saved.date,
      subjects: saved.subjects,
      durationHours: saved.durationHours,
      shortNote: saved.shortNote,
      topic: saved.topic,
      topicUnit: saved.topicUnit,
    };
    await saveCloseoutDraft(draft, session, followUps);
    return { id, session };
  });
}

export async function listPastScheduledSessions(beforeDate: string): Promise<Session[]> {
  return db.sessions
    .where("date").below(beforeDate)
    .and((s) => s.status === "SCHEDULED")
    .toArray();
}

export async function updateSession(id: string, patch: Partial<Session>): Promise<void> {
  if (patch.durationHours !== undefined) {
    assertDurationWithinBounds(patch.durationHours);
  }

  const finalPatch: Partial<Session> = { ...patch, updatedAt: timestamp() };
  const session = await db.sessions.get(id);
  // Keputusan pemilik 2026-12-13: sesi yang sudah masuk laporan final tidak boleh
  // diubah lewat jalur biasa. Perbaikan harus lewat buka kunci laporan.
  const claimedByFinal = await db.reports
    .filter((report) => reportStatus(report) === "confirmed" && (report.sessionIds ?? []).includes(id))
    .first();
  if (claimedByFinal) {
    throw new Error(
      "Sesi ini sudah masuk laporan final. Batalkan tagihannya lalu buka kunci laporan bila perlu diperbaiki.",
    );
  }

  // ── Pemilik sesi berganti → tarif ikut pindah (keputusan pemilik 2026-10-05) ──
  // Memindahkan sesi memindahkan tagihannya, jadi nominalnya harus memakai tarif
  // murid yang benar-benar les — aturan yang sama dengan `createSession`.
  // `rateSnapshot` yang menentukan angka akhir: `markSessionDone` menghitung ulang
  // `cost` dari snapshot itu saat sesi ditutup. **Nominal manual tutor tidak
  // dihitung ulang** — itu pernyataan eksplisit, bukan sisa data.
  const muridBaru = session && typeof patch.studentId === "string" && patch.studentId !== session.studentId
    ? await db.students.get(patch.studentId)
    : undefined;
  /** Tarif & kebijakan yang berlaku sesudah patch: milik pemilik baru bila berganti. */
  const tarifEfektif = muridBaru?.hourlyRate ?? session?.rateSnapshot;
  const perSessionEfektif = muridBaru
    ? billingPolicyOf(muridBaru) === "session_count"
    : session ? await isPerSessionStudent(session.studentId) : false;
  const durasiEfektif = patch.durationHours ?? session?.durationHours;
  /**
   * `null` dan `undefined` sama-sama berarti otomatis (lihat `Session`), jadi
   * pemeriksaan di bawah memakai satu predikat domain — bukan `!== undefined`
   * yang membuat `null` diperlakukan sebagai nominal manual dan mempertahankan
   * biaya murid lama saat sesi berpindah pemilik.
   */
  const manualSaatIni = session ? manualSessionCost(session) : undefined;

  // Manual cost override takes precedence over auto-calculation.
  if (patch.costOverride !== undefined) {
    if (patch.costOverride === null || patch.costOverride <= 0) {
      // Tutor cleared the override → recalculate auto cost
      if (session && tarifEfektif !== undefined && durasiEfektif !== undefined) {
        finalPatch.cost = sessionCost(tarifEfektif, durasiEfektif, perSessionEfektif);
        finalPatch.costOverride = undefined;
        if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
      }
    } else {
      // Store manual override as-is
      finalPatch.cost = patch.costOverride;
      finalPatch.costOverride = patch.costOverride;
      if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
    }
  } else if (patch.durationHours !== undefined) {
    // ── Durasi berubah: nominal manual DIPERTAHANKAN (keputusan pemilik 2026-10-14) ──
    //
    // Sebelum ini cabang ini selalu menghitung ulang dari tarif dan **melepas**
    // `costOverride`. Akibatnya memperbaiki durasi sesi menghapus harga yang sudah
    // disepakati tanpa tutor sadar: sesi 2 jam bernominal manual Rp 175.000 yang
    // durasinya dibetulkan menjadi 3 jam berubah sendiri menjadi Rp 750.000, dan
    // angka itulah yang dibaca tagihan. Itu bertabrakan dengan D2/`ATURAN-AI.md` §5
    // ("nominal manual adalah pernyataan eksplisit tutor, tidak boleh dihitung ulang
    // mesin") yang sudah dipegang `markSessionDone`, `updateSeriesSessions` (ganti
    // murid), dan panel "Kelola sesi" di Beranda.
    //
    // Alasan lama (W3/W7) tetap dihormati: `cost` dan `costOverride` tidak boleh
    // bertentangan. Karena itu keduanya ditulis **berpasangan** pada nilai manual
    // yang sama — bukan dibiarkan berbeda. Tutor yang memang ingin kembali ke
    // hitungan otomatis melepasnya secara eksplisit lewat `costOverride: null`
    // (tombol "↺ Pakai hitungan otomatis" di modal catatan sesi).
    if (manualSaatIni !== undefined) {
      finalPatch.cost = manualSaatIni;
      if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
    } else if (session && tarifEfektif !== undefined) {
      finalPatch.cost = sessionCost(tarifEfektif, patch.durationHours, perSessionEfektif);
      finalPatch.costOverride = undefined;
      if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
    }
  } else if (muridBaru && session && manualSaatIni === undefined) {
    // Hanya pemiliknya yang berganti → nominal dihitung ulang dari tarif murid baru.
    finalPatch.rateSnapshot = muridBaru.hourlyRate;
    finalPatch.cost = sessionCost(muridBaru.hourlyRate, session.durationHours, perSessionEfektif);
    // Normalisasi `null`/0 lama: nilainya berarti otomatis, bukan nominal manual.
    finalPatch.costOverride = undefined;
  } else if (muridBaru) {
    // Ada nominal manual: jumlahnya dibiarkan apa adanya, tetapi `rateSnapshot`
    // tetap mengikuti pemilik baru supaya perhitungan berikutnya memakai tarif
    // murid yang benar-benar les.
    finalPatch.rateSnapshot = muridBaru.hourlyRate;
  }

  await db.sessions.update(id, finalPatch);

  // ── Jejak audit (butir C5, keputusan pemilik 2026-10-15) ────────────────────
  // Sebelum ini pembatalan, ketidakhadiran, penjadwalan ulang, dan penghapusan
  // menulis jejak, sedangkan **mengubah** sesi tidak — padahal mengubah tanggal,
  // jam, durasi, atau murid ikut menentukan apa yang ditagih. Yang dicatat hanya
  // kolom yang benar-benar berubah, dan `logAudit` sendiri best-effort sehingga
  // kegagalan menulis jejak tidak pernah menggagalkan penyimpanan sesi.
  const jejak = ringkasanPerubahanSesi(session, finalPatch);
  if (jejak) await logAudit("session.update", "session", id, jejak);
}

export async function listSessionsByStudent(studentId: string): Promise<Session[]> {
  return db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "DONE")
    .sortBy("date");
}

export async function listSessionsForMonth(month: string): Promise<Session[]> {
  const { start, end } = monthRange(month);
  return db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => s.status === "DONE")
    .toArray();
}

/** A completed lesson, or a no-show explicitly configured to remain chargeable. */
export function isBillableSession(session: Pick<Session, "status" | "noShowBillable">): boolean {
  return session.status === "DONE" || (session.status === "NO_SHOW" && session.noShowBillable === true);
}

/** Stable order used when a billing batch must always claim the oldest work first. */
export function compareSessionsChronologically(
  a: Pick<Session, "date" | "time" | "id">,
  b: Pick<Session, "date" | "time" | "id">,
): number {
  return a.date.localeCompare(b.date)
    || (a.time ?? "").localeCompare(b.time ?? "")
    || a.id.localeCompare(b.id);
}

/** Revenue-only query; keeps chargeable no-shows out of academic lesson history. */
export async function listBillableSessionsForMonth(month: string): Promise<Session[]> {
  const { start, end } = monthRange(month);
  return db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => isBillableSession(s))
    .toArray();
}

/** Semua sesi billable lintas bulan — sumber resolusi invoice legacy untuk
 *  daftar tagihan flat (tanpa folder bulan) di Keuangan. */
export async function listAllBillableSessions(): Promise<Session[]> {
  return db.sessions.filter((s) => isBillableSession(s)).toArray();
}

export interface LegacyMonthlyNoShow {
  session: Session;
  student: Student;
}

/**
 * No-show lama murid NON-paket yang ditandai "tetap tagihkan" tetapi belum
 * tercakup tagihan mana pun. Cakupan dihitung dari Payment yang menunjuk
 * laporan dan laporan itu memuat sesi tersebut — laporan draf atau laporan
 * tanpa tagihan TIDAK menutupi. Tagihan manual tanpa tautan tidak bisa
 * menutupi secara teknis, jadi baris tetap muncul dan UI memberi label
 * "periksa dulu".
 */
export async function listLegacyMonthlyNoShows(): Promise<LegacyMonthlyNoShow[]> {
  const [sessions, reports, payments, students] = await Promise.all([
    db.sessions.filter((session) => session.status === "NO_SHOW" && session.noShowBillable === true).toArray(),
    db.reports.toArray(),
    db.payments.toArray(),
    db.students.toArray(),
  ]);
  const reportById = new Map(reports.map((report) => [report.id, report]));
  const coveredSessionIds = new Set<string>();
  for (const payment of payments) {
    if (!payment.reportId) continue;
    const report = reportById.get(payment.reportId);
    if (!report) continue;
    for (const sessionId of report.sessionIds) coveredSessionIds.add(sessionId);
  }
  const studentById = new Map(students.map((student) => [student.id, student]));
  return sessions
    .filter((session) => {
      if (coveredSessionIds.has(session.id)) return false;
      const student = studentById.get(session.studentId);
      return Boolean(student) && billingPolicyOf(student!) !== "session_count";
    })
    .map((session) => ({ session, student: studentById.get(session.studentId)! }))
    .sort((a, b) => compareSessionsChronologically(a.session, b.session));
}

export async function listBillableSessionsByStudentMonth(studentId: string, month: string): Promise<Session[]> {
  const { start, end } = monthRange(month);
  const sessions = await db.sessions
    .where("studentId").equals(studentId)
    .and((s) => isBillableSession(s) && s.date >= start && s.date <= end)
    .toArray();
  return sessions.sort(compareSessionsChronologically);
}

/** Billing query for an arbitrary inclusive period, including chargeable no-shows. */
export async function listBillableSessionsByStudentRange(
  studentId: string, start: string, end: string
): Promise<Session[]> {
  const sessions = await db.sessions
    .where("studentId").equals(studentId)
    .and((s) => isBillableSession(s) && s.date >= start && s.date <= end)
    .toArray();
  return sessions.sort(compareSessionsChronologically);
}

/**
 * Resolve the session rows printed on an invoice.
 *
 * A report-backed payment uses the report's sessionIds as the authoritative
 * snapshot. `bulkGet` preserves the requested order, so a partial report never
 * absorbs other sessions merely because their dates overlap its period.
 * Legacy/manual payments retain the previous period/month fallback, but use
 * billing semantics (DONE + explicitly chargeable NO_SHOW). A standalone
 * manual invoice beside a report invoice intentionally has no session rows:
 * reusing the report's sessions would make the invoice look double-billed.
 */
export async function listInvoiceSessions(
  payment: Pick<Payment, "studentId" | "month" | "reportId" | "periodStart" | "periodEnd">
): Promise<Session[]> {
  if (payment.reportId) {
    const report = await db.reports.get(payment.reportId);
    if (!report) return [];
    const rows = await db.sessions.bulkGet(report.sessionIds);
    return rows.filter((session): session is Session => session !== undefined);
  }
  const hasReportInvoice = await db.payments
    .where("[studentId+month]")
    .equals([payment.studentId, payment.month])
    .filter((candidate) => Boolean(candidate.reportId))
    .count();
  if (hasReportInvoice > 0) return [];
  if (payment.periodStart && payment.periodEnd) {
    return listBillableSessionsByStudentRange(payment.studentId, payment.periodStart, payment.periodEnd);
  }
  return listBillableSessionsByStudentMonth(payment.studentId, payment.month);
}

export async function listSessionsByStudentMonth(
  studentId: string, month: string
): Promise<Session[]> {
  const { start, end } = monthRange(month);
  return db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "DONE" && s.date >= start && s.date <= end)
    .sortBy("date");
}

/** Sesi DONE murid dalam rentang tanggal bebas [start, end] — dasar rekap periode. */
export async function listSessionsByStudentRange(
  studentId: string, start: string, end: string
): Promise<Session[]> {
  const sessions = await db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "DONE" && s.date >= start && s.date <= end)
    .toArray();
  return sessions.sort(compareSessionsChronologically);
}

export async function listScheduledForMonth(month: string): Promise<Session[]> {
  const { start, end } = monthRange(month);
  return db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => s.status === "SCHEDULED")
    .toArray();
}

export async function listAllSessionsForMonth(month: string): Promise<Session[]> {
  const { start, end } = monthRange(month);
  return db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => s.status !== "CANCELLED" && s.status !== "RESCHEDULED")
    .toArray();
}

export async function listAllSessionsForWeek(weekStart: string, weekEnd: string): Promise<Session[]> {
  return db.sessions
    .where("date").between(weekStart, weekEnd, true, true)
    .and((s) => s.status !== "CANCELLED" && s.status !== "RESCHEDULED")
    .toArray();
}

export async function listDoneSessionsForDate(date: string): Promise<Session[]> {
  return db.sessions
    .where("date").equals(date)
    .and((s) => s.status === "DONE")
    .toArray();
}

/** Kolom sesi yang perubahannya meninggalkan jejak audit (butir C5). */
const KOLOM_JEJAK: ReadonlyArray<keyof Session> = [
  "date", "time", "durationHours", "studentId", "subjects", "status", "cost", "costOverride", "topic",
];

/** Batas panjang satu nilai di dalam baris jejak — cukup untuk dibaca, tidak untuk mengopi catatan. */
const JEJAK_MAKS = 40;

function ringkasNilai(value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  const teks = Array.isArray(value) ? value.join(", ") : String(value);
  return teks.length > JEJAK_MAKS ? `${teks.slice(0, JEJAK_MAKS - 1)}…` : teks;
}

/**
 * Ringkasan perubahan satu sesi untuk jejak audit — `date: 2026-10-01 → 2026-10-03 · jam: …`.
 *
 * Mengembalikan `undefined` bila tidak ada kolom yang benar-benar berubah, supaya
 * penyimpanan yang tidak mengubah apa pun (mis. panel disimpan dua kali) tidak
 * memenuhi Riwayat Aktivitas dengan baris kosong.
 */
export function ringkasanPerubahanSesi(
  lama: Partial<Session> | undefined,
  patch: Partial<Session>,
): string | undefined {
  const bagian: string[] = [];
  for (const kolom of KOLOM_JEJAK) {
    if (!(kolom in patch)) continue;
    const sebelum = lama?.[kolom];
    const sesudah = patch[kolom];
    if (sebelum === sesudah) continue;
    bagian.push(`${kolom}: ${ringkasNilai(sebelum)} → ${ringkasNilai(sesudah)}`);
  }
  return bagian.length > 0 ? bagian.join(" · ") : undefined;
}

/**
 * Batalkan sesi terjadwal — **keputusan pemilik 2026-12-11**: pembatalan TIDAK
 * dicatat sebagai baris, karena jadwal hanyalah rencana dan baris `CANCELLED`
 * hanya menumpuk data. Sebelum ini sesi ditandai `CANCELLED` dan tetap tersimpan.
 *
 * Sesi yang sudah masuk laporan tidak boleh hilang diam-diam: kalau ada laporan
 * yang mencakupnya, fungsi ini menolak dan meminta laporan itu dibatalkan dulu.
 */
export async function cancelSession(id: string, statusReason?: string): Promise<void> {
  const session = await db.sessions.get(id);
  if (!session) throw new Error("Session not found");
  if (session.status !== "SCHEDULED") throw new Error("Only scheduled sessions can be cancelled");
  const terlapor = await db.reports.filter((r) => r.sessionIds.includes(id)).first();
  if (terlapor) throw new Error("Sesi sudah masuk laporan. Batalkan laporannya lebih dahulu.");
  await db.sessions.delete(id);
  await logAudit(
    "session.cancel",
    "session",
    id,
    statusReason?.trim() || "Sesi terjadwal dibatalkan — baris dihapus",
  );
}

/**
 * Batalkan beberapa sesi sekaligus (fitur liburan, keputusan pemilik 2026-12-11).
 * Hanya sesi `SCHEDULED` yang belum masuk laporan yang dihapus; sisanya dilewati
 * dan tidak menggagalkan seluruh batch. Mengembalikan jumlah yang benar-benar dihapus.
 */
export async function cancelSessions(ids: string[], statusReason?: string): Promise<number> {
  const unik = [...new Set(ids)];
  if (unik.length === 0) return 0;
  let dihapus = 0;
  await db.transaction("rw", db.sessions, db.reports, async () => {
    const reports = await db.reports.toArray();
    const terlapor = new Set<string>();
    for (const r of reports) for (const sid of r.sessionIds) terlapor.add(sid);
    for (const id of unik) {
      const s = await db.sessions.get(id);
      if (!s || s.status !== "SCHEDULED" || terlapor.has(id)) continue;
      await db.sessions.delete(id);
      dihapus += 1;
    }
  });
  if (dihapus > 0) {
    await logAudit(
      "session.cancel",
      "session",
      "bulk",
      `${dihapus} sesi terjadwal dibatalkan${statusReason?.trim() ? ` — ${statusReason.trim()}` : ""}`,
    );
  }
  return dihapus;
}

/** Sesi terjadwal dalam rentang tanggal (dipakai pembatalan masal). */
export async function listScheduledBetween(
  start: string,
  end: string,
  studentId?: string,
): Promise<Session[]> {
  return db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => s.status === "SCHEDULED" && (!studentId || s.studentId === studentId))
    .toArray();
}

/** Jumlah baris `CANCELLED` lama yang bisa dibersihkan (tanpa menyentuh yang masih dirujuk laporan). */
export async function countCancelledSessions(): Promise<number> {
  const reports = await db.reports.toArray();
  const dirujuk = new Set<string>();
  for (const r of reports) for (const sid of r.sessionIds ?? []) dirujuk.add(sid);
  return db.sessions.filter((s) => s.status === "CANCELLED" && !dirujuk.has(s.id)).count();
}

/**
 * Bersihkan baris `CANCELLED` lama — sisa aturan sebelum 2026-12-11.
 * Sesi yang masih dirujuk laporan atau invoice dilewati supaya tidak ada angka
 * yang kehilangan sumbernya. Sekali jalan, dipicu tutor dari Pengaturan.
 */
export async function purgeCancelledSessions(): Promise<number> {
  let dihapus = 0;
  await db.transaction("rw", db.sessions, db.reports, async () => {
    const reports = await db.reports.toArray();
    const dirujuk = new Set<string>();
    for (const r of reports) for (const sid of r.sessionIds ?? []) dirujuk.add(sid);
    const rows = await db.sessions
      .filter((s) => s.status === "CANCELLED" && !dirujuk.has(s.id))
      .toArray();
    if (rows.length > 0) await db.sessions.bulkDelete(rows.map((r) => r.id));
    dihapus = rows.length;
  });
  if (dihapus > 0) {
    await logAudit("session.purge", "session", "purge", `${dihapus} sesi batal lama dibersihkan`);
  }
  return dihapus;
}

export async function markSessionNoShow(
  id: string,
  input: { reason?: string; billable: boolean },
): Promise<void> {
  const session = await db.sessions.get(id);
  if (!session) throw new Error("Session not found");
  if (session.status !== "SCHEDULED") throw new Error("Only scheduled sessions can be marked no-show");
  await db.sessions.update(id, {
    status: "NO_SHOW",
    statusReason: input.reason?.trim() || undefined,
    noShowBillable: input.billable,
    updatedAt: timestamp(),
  });
  await logAudit(
    "session.no_show",
    "session",
    id,
    `${input.billable ? "Ditagihkan" : "Tidak ditagihkan"}${input.reason?.trim() ? ` — ${input.reason.trim()}` : ""}`,
  );
}

export async function rescheduleSession(
  id: string,
  input: { date: string; time?: string; durationHours: number; reason?: string },
): Promise<string> {
  const session = await db.sessions.get(id);
  if (!session) throw new Error("Session not found");
  if (session.status !== "SCHEDULED") throw new Error("Only scheduled sessions can be rescheduled");
  if (input.date < todayWIB()) throw new Error("Tanggal pengganti tidak boleh sudah lewat");
  assertDurationWithinBounds(input.durationHours);

  const perSession = await isPerSessionStudent(session.studentId);
  const replacementId = crypto.randomUUID();
  const now = timestamp();
  const replacement: Session = {
    id: replacementId,
    studentId: session.studentId,
    date: input.date,
    time: input.time,
    durationHours: input.durationHours,
    subjects: [],
    shortNote: "",
    status: "SCHEDULED",
    rateSnapshot: session.rateSnapshot,
    cost: sessionCost(session.rateSnapshot, input.durationHours, perSession),
    rescheduledFromId: id,
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction("rw", db.sessions, async () => {
    await db.sessions.update(id, {
      status: "RESCHEDULED",
      statusReason: input.reason?.trim() || undefined,
      rescheduledToId: replacementId,
      updatedAt: now,
    });
    await db.sessions.add(replacement);
  });
  await logAudit(
    "session.reschedule",
    "session",
    id,
    `${session.date}${session.time ? ` ${session.time}` : ""} → ${input.date}${input.time ? ` ${input.time}` : ""}${input.reason?.trim() ? ` — ${input.reason.trim()}` : ""}`,
  );
  return replacementId;
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction("rw", db.students, db.sessions, db.followUps, db.reports, db.payments, async () => {
    const session = await db.sessions.get(id);
    const affectedReports = await db.reports
      .filter((report) => report.sessionIds.includes(id))
      .toArray();
    const reportPayments = new Map<string, Payment | undefined>();
    for (const report of affectedReports) {
      const payment = await db.payments.where("reportId").equals(report.id).first();
      reportPayments.set(report.id, payment);
      if (report.billingMode === "session_count") {
        if (reportStatus(report) === "draft") {
          throw new Error("Sesi ada di draft paket. Hapus draft laporan terlebih dahulu.");
        }
        if (payment?.status === "UNPAID" && payment.source !== "manual") {
          throw new Error("Sesi sudah masuk tagihan paket. Batalkan tagihan di Keuangan terlebih dahulu.");
        }
        throw new Error("Sesi sudah masuk tagihan paket yang lunas atau diedit manual, sehingga tidak dapat dihapus.");
      }
    }
    // Keputusan pemilik 2026-12-13: laporan final biasa juga mengunci sesinya.
    const claimedByFinalOrdinary = affectedReports.find(
      (report) => report.billingMode !== "session_count" && reportStatus(report) === "confirmed",
    );
    if (claimedByFinalOrdinary) {
      throw new Error(
        "Sesi ini sudah masuk laporan final. Batalkan tagihannya lalu buka kunci laporan bila perlu diperbaiki.",
      );
    }

    await db.sessions.delete(id);
    await db.followUps
      .filter((f) => f.sourceSessionId === id)
      .modify((f) => { delete f.sourceSessionId; });
    for (const report of affectedReports) {
      const payment = reportPayments.get(report.id);

      const sessionIds = report.sessionIds.filter((sid) => sid !== id);
      // Hitung ulang total laporan dari sesi yang tersisa agar tidak melayang.
      const remaining = await db.sessions.bulkGet(sessionIds);
      const totalHours = remaining.reduce((sum, item) => sum + (item?.durationHours ?? 0), 0);
      const totalCost = remaining.reduce((sum, item) => sum + (item?.cost ?? 0), 0);
      await db.reports.update(report.id, { sessionIds, totalHours, totalCost });
      // Tagihan yang terbit dari laporan periode ikut disesuaikan — asal
      // belum lunas dan belum diedit manual (nominalnya sudah disepakati).
      if (payment && payment.status === "UNPAID" && payment.source !== "manual") {
        if (totalCost > 0) {
          await db.payments.update(payment.id, { totalCost });
        } else {
          await db.payments.delete(payment.id); // sesi sudah nol — tagihan hantu dihapus
        }
      }
    }

    // Jaga konsistensi keuangan: tagihan otomatis (auto, UNPAID) harus mencerminkan
    // sesi billable yang tersisa di bulan itu. Sesi yang dihapus bisa pernah masuk
    // tagihan (piutang hantu) — atau sesi billable yang ditambah SETELAH closeMonth
    // yang tidak pernah masuk tagihan. Jadi hitung ulang dari sesi yang tersisa,
    // bukan sekadar mengurangi biaya sesi yang dihapus.
    // Tagihan manual/PAID sengaja dibiarkan: nominalnya sudah disepakati/diterima.
    // Tagihan terikat laporan periode sudah disesuaikan lewat laporan di atas.
    if (session && isBillableSession(session)) {
      const month = session.date.slice(0, 7);
      const payments = await db.payments
        .where({ studentId: session.studentId })
        .filter((p) => p.month === month)
        .toArray();
      const payment = payments.find((p) => !p.reportId); // hindari tagihan laporan (ada 2+ baris sebulan)
      if (payment && payment.status === "UNPAID" && payment.source === "auto" && !payment.reportId) {
        const { start, end } = monthRange(month);
        const remaining = await db.sessions
          .filter((s) => s.studentId === session.studentId && isBillableSession(s) && s.date >= start && s.date <= end)
          .toArray();
        await db.payments.update(payment.id, {
          totalCost: Math.max(0, remaining.reduce((sum, s) => sum + s.cost, 0)),
        });
      }

      const student = await db.students.get(session.studentId);
      if (student?.billingPolicy === "session_count" && student.pendingBillingPolicy) {
        const confirmedCoveredIds = new Set(
          (await db.reports.where({ studentId: session.studentId }).toArray())
            .filter((report) => reportStatus(report) === "confirmed")
            .flatMap((report) => report.sessionIds),
        );
        const unbilledCount = await db.sessions
          .where({ studentId: session.studentId })
          .filter((candidate) => isBillableSession(candidate) && !confirmedCoveredIds.has(candidate.id))
          .count();
        if (unbilledCount === 0) {
          await db.students.update(student.id, {
            billingPolicy: student.pendingBillingPolicy,
            pendingBillingPolicy: undefined,
          });
        }
      }
    }
  });
  await logAudit("session.delete", "session", id);
}

// ── Scheduling ─────────────────────────────────────────────────────

export async function scheduleSession(
  input: { studentId: string; date: string; time?: string; durationHours: number }
): Promise<string> {
  const student = await db.students.get(input.studentId);
  if (!student) throw new Error("Student not found");
  assertDurationWithinBounds(input.durationHours);
  const id = crypto.randomUUID();
  const now = timestamp();
  const rateSnapshot = student.hourlyRate;
  await db.sessions.add({
    id,
    studentId: input.studentId,
    date: input.date,
    time: input.time,
    durationHours: input.durationHours,
    subjects: [],
    shortNote: "",
    status: "SCHEDULED",
    rateSnapshot,
    cost: sessionCost(rateSnapshot, input.durationHours, billingPolicyOf(student) === "session_count"),
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function scheduleBatch(
  items: { studentId: string; date: string; time?: string; durationHours: number }[],
  seriesId?: string
): Promise<number> {
  if (!items.length) return 0;
  const studentId = items[0].studentId;
  if (items.some((item) => item.studentId !== studentId)) {
    throw new Error("Batch schedule must use the same student");
  }
  for (const item of items) {
    assertDurationWithinBounds(item.durationHours);
  }
  const student = await db.students.get(studentId);
  if (!student) throw new Error("Student not found");
  const rateSnapshot = student.hourlyRate;
  const now = timestamp();
  const sid = seriesId ?? crypto.randomUUID();
  const sessions = items.map((item) => ({
    id: crypto.randomUUID(),
    studentId: item.studentId,
    date: item.date,
    time: item.time,
    durationHours: item.durationHours,
    subjects: [] as string[],
    shortNote: "",
    status: "SCHEDULED" as const,
    seriesId: sid,
    rateSnapshot,
    cost: sessionCost(rateSnapshot, item.durationHours, billingPolicyOf(student) === "session_count"),
    createdAt: now,
    updatedAt: now,
  }));
  await db.sessions.bulkAdd(sessions);
  return sessions.length;
}

export type CancelMode = "this" | "future" | "all";

/**
 * Batalkan sesi seri sesuai cakupan — **keputusan pemilik 2026-12-11**
 * (D21/D22): mode `future`/`all` menghapus baris `SCHEDULED` target, bukan
 * menandai `CANCELLED`, dan menulis satu jejak audit untuk seluruh aksi.
 * Bila salah satu sesi target dirujuk laporan apa pun (draft/confirmed),
 * seluruh operasi ditolak tanpa penghapusan sebagian. Mode `this` tetap
 * lewat `cancelSession`.
 */
export async function cancelSeriesSessions(
  session: { id: string; seriesId?: string; date: string },
  mode: CancelMode,
  statusReason?: string,
): Promise<void> {
  if (!session.seriesId || mode === "this") {
    await cancelSession(session.id, statusReason);
    return;
  }
  const reason = statusReason?.trim();
  let dihapus = 0;
  await db.transaction("rw", db.sessions, db.reports, async () => {
    const all = await db.sessions
      .filter((s) => s.seriesId === session.seriesId && s.status === "SCHEDULED")
      .toArray();
    const toCancel = mode === "all"
      ? all
      : all.filter((s) => s.date >= session.date);
    const ids = toCancel.map((s) => s.id);
    if (ids.length === 0) return;
    const reports = await db.reports.toArray();
    const dirujuk = new Set<string>();
    for (const r of reports) for (const sid of r.sessionIds ?? []) dirujuk.add(sid);
    if (ids.some((id) => dirujuk.has(id))) {
      throw new Error("Sesi sudah masuk laporan. Batalkan laporannya lebih dahulu.");
    }
    await db.sessions.bulkDelete(ids);
    dihapus = ids.length;
  });
  if (dihapus > 0) {
    await logAudit(
      "session.cancel",
      "session",
      `series:${session.seriesId}`,
      `${dihapus} sesi seri dibatalkan${reason ? ` — ${reason}` : ""}`,
    );
  }
}

export async function listScheduledForStudent(studentId: string, fromDate?: string): Promise<Session[]> {
  const from = fromDate ?? "0000-00-00";
  return db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "SCHEDULED" && s.date >= from)
    .sortBy("date");
}

export async function listAllUpcomingScheduled(fromDate: string): Promise<Session[]> {
  return db.sessions
    .where("date").aboveOrEqual(fromDate)
    .and((s) => s.status === "SCHEDULED")
    .sortBy("date");
}

export type EditMode = "this" | "future" | "all";

/**
 * Patch jalur seri. `costOverride: null` adalah perintah eksplisit untuk
 * melepas nominal manual dan menghitung ulang dari tarif yang berlaku. Angka
 * manual tidak diterima di jalur seri karena nominal per sesi bisa berbeda dan
 * tidak boleh ditulis massal tanpa pilihan tutor.
 */
export type SeriesSessionPatch =
  Partial<Pick<Session, "time" | "durationHours" | "studentId" | "date">>
  & { costOverride?: null };

export async function updateSeriesSessions(
  session: { id: string; seriesId?: string; date: string },
  patch: SeriesSessionPatch,
  mode: EditMode
): Promise<void> {
  if (patch.durationHours !== undefined) {
    assertDurationWithinBounds(patch.durationHours);
  }
  if (!session.seriesId || mode === "this") {
    await updateSession(session.id, patch);
    return;
  }
  const all = await db.sessions
    .filter((s) => s.seriesId === session.seriesId && s.status === "SCHEDULED")
    .toArray();
  const toUpdate = mode === "all" ? all : all.filter((s) => s.date >= session.date);
  const perSession = all.length > 0 ? await isPerSessionStudent(all[0].studentId) : false;
  // Pemilik sesi berganti (keputusan pemilik 2026-10-05) → tarif ikut pindah, sama
  // seperti pada `updateSession`. Ini jalur tulis SERI: ia tidak lewat `updateSession`,
  // jadi aturannya harus ada di sini juga.
  const muridBaru = typeof patch.studentId === "string" && all.some((s) => s.studentId !== patch.studentId)
    ? await db.students.get(patch.studentId)
    : undefined;
  const perSessionBaru = muridBaru ? billingPolicyOf(muridBaru) === "session_count" : false;
  const now = timestamp();
  const perubahan: { id: string; date: string; jejak: string }[] = [];
  await db.transaction("rw", db.sessions, async () => {
    for (const s of toUpdate) {
      const finalPatch: Partial<Session> = { ...patch, updatedAt: now };
      const manual = manualSessionCost(s);
      const durasi = patch.durationHours ?? s.durationHours;
      const rate = muridBaru?.hourlyRate ?? s.rateSnapshot;
      const perSessionEfektif = muridBaru ? perSessionBaru : perSession;

      if (patch.costOverride === null) {
        // Pilihan eksplisit "pakai tarif murid baru": lepas nominal manual
        // seluruh cakupan, lalu hitung ulang—juga saat durasi tidak berubah.
        finalPatch.cost = sessionCost(rate, durasi, perSessionEfektif);
        finalPatch.costOverride = undefined;
        if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
      } else if (manual !== undefined) {
        // Nominal manual tutor dipertahankan. `cost` ditulis berpasangan hanya
        // saat durasinya ikut berubah, supaya keduanya tidak pernah bertentangan.
        if (patch.durationHours !== undefined) finalPatch.cost = manual;
        if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
      } else if (patch.durationHours !== undefined || muridBaru) {
        finalPatch.cost = sessionCost(rate, durasi, perSessionEfektif);
        finalPatch.costOverride = undefined;
        if (muridBaru) finalPatch.rateSnapshot = muridBaru.hourlyRate;
      }
      await db.sessions.update(s.id, finalPatch);
      const jejak = ringkasanPerubahanSesi(s, finalPatch);
      if (jejak) perubahan.push({ id: s.id, date: s.date, jejak });
    }
  });
  // Jejak audit sesudah transaksi berhasil: satu entri agregat seri (pola yang
  // sama dengan `cancelSeriesSessions`, D21/D22) berisi jumlah + ringkasan tiap
  // sesi yang benar-benar berubah. Tanpa perubahan nyata tidak menulis entri kosong.
  if (perubahan.length > 0) {
    const rincian = perubahan.map((p) => `${p.date} (${p.id}): ${p.jejak}`).join(" | ");
    await logAudit(
      "session.update",
      "session",
      `series:${session.seriesId}`,
      `${perubahan.length} sesi seri diubah · ${rincian}`,
    );
  }
}

// ── Conflicts ──────────────────────────────────────────────────────

export async function findConflicts(
  dates: string[], time: string, durationHours: number
): Promise<{ date: string; studentName: string; time: string }[]> {
  if (!dates.length || !time) return [];
  const startMin = timeToMin(time);
  const endMin   = startMin + durationHours * 60;
  const start = dates[0]; const end = dates[dates.length - 1];
  const candidates = await db.sessions
    .where("date").between(start, end, true, true)
    .and((s) => s.status === "SCHEDULED" && s.time != null && dates.includes(s.date))
    .toArray();
  const conflicts: { date: string; studentName: string; time: string }[] = [];
  for (const s of candidates) {
    const sStart = timeToMin(s.time!);
    const sEnd   = sStart + s.durationHours * 60;
    if (startMin < sEnd && endMin > sStart) {
      const student = await db.students.get(s.studentId);
      conflicts.push({ date: s.date, studentName: student?.name ?? "—", time: s.time! });
    }
  }
  return conflicts;
}

// ── Other ──────────────────────────────────────────────────────────

export async function recentShortNotes(limit = 50): Promise<string[]> {
  const notes = await db.sessions
    .orderBy("createdAt")
    .reverse()
    .limit(limit)
    .toArray();
  const seen = new Set<string>();
  const distinct: string[] = [];
  for (const s of notes) {
    if (s.shortNote && !seen.has(s.shortNote)) {
      seen.add(s.shortNote);
      distinct.push(s.shortNote);
    }
  }
  return distinct;
}

export async function getLastDoneSession(studentId: string): Promise<Session | undefined> {
  const all = await db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "DONE")
    .sortBy("date");
  return all[all.length - 1];
}

/** Ambil N sesi DONE terakhir untuk satu murid, terurut dari terbaru. */
export async function getRecentDoneSessions(
  studentId: string, limit = 5
): Promise<Session[]> {
  const all = await db.sessions
    .where("studentId").equals(studentId)
    .and((s) => s.status === "DONE")
    .sortBy("date");
  return all.slice(-limit).reverse();
}

// ── Streak ─────────────────────────────────────────────────────────

// (getStreak dihapus — dead code tanpa pemanggil)
