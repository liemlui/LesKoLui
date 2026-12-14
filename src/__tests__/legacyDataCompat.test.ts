/**
 * Bentuk data lama — bukti bahwa jalur baca tidak menulis dan pemulihan
 * snapshot lama meminta konfirmasi khusus (keputusan pemilik K2 · K7).
 *
 * Yang diuji di sini adalah **bentuk**, bukan perilaku baru:
 * - laporan tanpa `status`, `billingMode`, `periodStart`, `periodEnd`;
 * - pembayaran tanpa `source`, `dueAt`, `reportId`;
 * - snapshot pembatalan **tanpa** `sessions` (dibuat sebelum rincian disimpan);
 * - **dua panel baru v1.128.0** (pemakaian AI dan penyimpanan) membaca seluruh
 *   tabel lama tanpa menulis satu baris pun — termasuk `settings` lama yang
 *   belum punya `lastBackupAt`/`monthlyBudgetIdr` dan draf yang belum punya foto.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import {
  reportStatus,
  type AuditEntry,
  type CaptureDraft,
  type MonthlyReport,
  type Settings,
} from "../db/types";
import { ringkasAiSpendBulanIni } from "../lib/aiSpend";
import { ringkasPenyimpanan, ukurPenyimpanan } from "../lib/storageBreakdown";
import {
  InvoiceRestoreConfirmationRequired,
  encodeInvoiceCancelSnapshot,
  getCashSummary,
  getReport,
  listInvoiceCancellations,
  listInvoiceSessions,
  listLegacyMonthlyNoShows,
  listPaymentsByReport,
  restoreCancelledInvoice,
} from "../db/repos";

const STUDENT = {
  id: "legacy-student",
  name: "Murid Lama",
  level: "MYP" as const,
  subjects: ["Math"],
  parentContact: { phone: "0800000000" },
  hourlyRate: 200_000,
  active: true,
  enrolledAt: "2025-01-01",
};

const SESSION = {
  id: "legacy-session",
  studentId: STUDENT.id,
  date: "2025-06-02",
  durationHours: 2,
  subjects: ["Math"],
  shortNote: "sesi lama",
  status: "DONE" as const,
  rateSnapshot: 200_000,
  cost: 400_000,
  createdAt: "2025-06-02T00:00:00.000Z",
  updatedAt: "2025-06-02T00:00:00.000Z",
};

const REPORT = {
  id: "legacy-report",
  studentId: STUDENT.id,
  month: "2025-06",
  sessionIds: [SESSION.id],
  templateKey: { themeId: "blue", layoutId: "cards" },
  summaryText: "ringkasan lama",
  totalHours: 2,
  totalCost: 400_000,
  createdAt: "2025-06-30T00:00:00.000Z",
  // sengaja tanpa status, billingMode, periodStart, periodEnd
} as unknown as MonthlyReport;

const PAYMENT = {
  id: "legacy-payment",
  studentId: STUDENT.id,
  month: "2025-06",
  totalCost: 400_000,
  status: "PAID" as const,
  paidAt: "2025-06-05",
  // sengaja tanpa source, dueAt, reportId, periodStart, periodEnd
};

async function seedLegacy() {
  await db.students.add(STUDENT);
  await db.sessions.add(SESSION);
  await db.reports.add(REPORT);
  await db.payments.add(PAYMENT);
}

async function snapshot(): Promise<string> {
  return JSON.stringify({
    students: await db.students.toArray(),
    sessions: await db.sessions.toArray(),
    reports: await db.reports.toArray(),
    payments: await db.payments.toArray(),
    expenses: await db.expenses.toArray(),
    auditLog: await db.auditLog.toArray(),
  });
}

beforeEach(async () => {
  await db.students.clear();
  await db.sessions.clear();
  await db.reports.clear();
  await db.payments.clear();
  await db.expenses.clear();
  await db.auditLog.clear();
});

describe("jalur baca bentuk lama", () => {
  it("membaca laporan/pembayaran lama tanpa menulis satu baris pun", async () => {
    await seedLegacy();
    const sebelum = await snapshot();

    const report = await getReport(STUDENT.id, "2025-06");
    expect(report?.id).toBe(REPORT.id);
    expect(reportStatus(report!)).toBe("confirmed");

    const cash = await getCashSummary(["2025-06"]);
    expect(cash[0].kasBersih).toBe(400_000);
    expect(cash[0].realisasi).toBe(400_000);

    const invoiceSessions = await listInvoiceSessions({
      studentId: STUDENT.id, month: "2025-06", reportId: undefined,
      periodStart: undefined, periodEnd: undefined,
    });
    expect(invoiceSessions.map((s) => s.id)).toContain(SESSION.id);

    expect(await listPaymentsByReport(REPORT.id)).toHaveLength(0);
    expect(await listLegacyMonthlyNoShows()).toEqual([]);
    expect(await listInvoiceCancellations()).toEqual([]);

    // Jalur baca tidak boleh menulis: termasuk `updatedAt`, status, atau periode.
    expect(await snapshot()).toBe(sebelum);
  });

  it("no-show lama tanpa tagihan tetap terbaca sebagai 'periksa dulu'", async () => {
    await seedLegacy();
    await db.sessions.add({
      ...SESSION,
      id: "legacy-noshow",
      date: "2025-06-09",
      status: "NO_SHOW" as const,
      noShowBillable: true,
      statusReason: "tidak hadir",
    });
    const sebelum = await snapshot();

    const rows = await listLegacyMonthlyNoShows();
    expect(rows.map((row) => row.session.id)).toEqual(["legacy-noshow"]);
    expect(await snapshot()).toBe(sebelum);
  });
});

describe("pemulihan snapshot lama tanpa rincian sesi", () => {
  /** Snapshot bentuk lama: `sessions` tidak ada, payment tanpa source/dueAt. */
  async function seedSnapshotLama(): Promise<string> {
    await db.students.add(STUDENT);
    await db.sessions.add(SESSION);
    await db.reports.add(REPORT);
    const payment = {
      id: "legacy-report-payment",
      studentId: STUDENT.id,
      month: "2025-06",
      totalCost: 400_000,
      status: "UNPAID" as const,
      reportId: REPORT.id,
      // tanpa source, dueAt, periodStart, periodEnd, createdAt
    };
    const snapshotId = crypto.randomUUID();
    await db.auditLog.add({
      id: snapshotId,
      action: "payment.cancel",
      entityType: "payment",
      entityId: payment.id,
      timestamp: "2025-07-01T00:00:00.000Z",
      details: encodeInvoiceCancelSnapshot({
        version: 1,
        kind: "report",
        payment,
        report: REPORT,
        sessionIds: [SESSION.id],
        // sengaja TANPA `sessions`
      }),
    });
    return snapshotId;
  }

  it("menolak tanpa konfirmasi, lalu memulihkan tanpa menambah field baru", async () => {
    const snapshotId = await seedSnapshotLama();

    const tanpaKonfirmasi = restoreCancelledInvoice(snapshotId);
    await expect(tanpaKonfirmasi).rejects.toBeInstanceOf(InvoiceRestoreConfirmationRequired);
    await tanpaKonfirmasi.catch((error: InvoiceRestoreConfirmationRequired) => {
      expect(error.kind).toBe("unverifiable");
      expect(error.message).toMatch(/tidak dapat diperiksa/i);
    });
    expect(await db.payments.get("legacy-report-payment")).toBeUndefined();

    const hasil = await restoreCancelledInvoice(snapshotId, { confirmUnverifiable: true });
    expect(hasil.status).toBe("restored");

    const payment = (await db.payments.get("legacy-report-payment"))!;
    expect(payment).toMatchObject({
      id: "legacy-report-payment",
      studentId: STUDENT.id,
      month: "2025-06",
      totalCost: 400_000,
      status: "UNPAID",
      reportId: REPORT.id,
    });
    // Field yang tidak ada di snapshot lama tidak diciptakan saat restore.
    expect(payment.source).toBeUndefined();
    expect(payment.dueAt).toBeUndefined();
    expect(payment.periodStart).toBeUndefined();
    expect(payment.periodEnd).toBeUndefined();
    expect(payment.createdAt).toBeUndefined();
  });

  it("menolak bila total sesi sekarang berbeda dari snapshot, walau dikonfirmasi", async () => {
    const snapshotId = await seedSnapshotLama();
    await db.sessions.update(SESSION.id, { durationHours: 1, cost: 200_000 });

    await expect(restoreCancelledInvoice(snapshotId, { confirmUnverifiable: true }))
      .rejects.toThrow(/berbeda dari snapshot/);
    expect(await db.payments.get("legacy-report-payment")).toBeUndefined();
  });
});

describe("panel v1.128.0 membaca data lama tanpa menulis", () => {
  /**
   * Sidik jari SELURUH tabel, bukan hanya enam yang dipakai tes di atas: panel
   * penyimpanan membaca dua belas tabel, jadi snapshot yang lebih sempit tidak
   * akan menangkap tulisan di tabel yang tidak ia sebut.
   *
   * Blob diringkas menjadi ukurannya — `JSON.stringify(Blob)` menghasilkan `{}`,
   * sehingga perubahan isi foto tanpa perubahan ukuran memang tidak terlihat.
   * Untuk yang dijaga di sini (tidak ada baris ditulis, diubah, atau dihapus),
   * sidik jari ini cukup, dan tes kedua membuktikan ia memang bisa berubah.
   */
  function sidikJari(nilai: unknown): unknown {
    return JSON.parse(
      JSON.stringify(nilai, (_kunci, v) =>
        typeof Blob !== "undefined" && v instanceof Blob ? { __blob: v.size } : v,
      ),
    );
  }

  async function snapshotSemua(): Promise<string> {
    return JSON.stringify(sidikJari({
      students: await db.students.toArray(),
      sessions: await db.sessions.toArray(),
      reports: await db.reports.toArray(),
      payments: await db.payments.toArray(),
      settings: await db.settings.toArray(),
      raporGrades: await db.raporGrades.toArray(),
      followUps: await db.followUps.toArray(),
      expenses: await db.expenses.toArray(),
      iaeeProjects: await db.iaeeProjects.toArray(),
      auditLog: await db.auditLog.toArray(),
      studyNotes: await db.studyNotes.toArray(),
      captureDrafts: await db.captureDrafts.toArray(),
    }));
  }

  /** `settings` bentuk lama: tanpa `lastBackupAt`, `lastPhotoShrinkAt`, `monthlyBudgetIdr`. */
  const SETTINGS_LAMA = {
    id: "app",
    tutorProfile: { name: "Tutor Lama", phone: "0800000000" },
    defaultRate: 200_000,
    paymentInfo: "",
    subjects: ["Math"],
    ai: { enabled: false, model: "deepseek-chat" },
    templatePref: {},
  } as unknown as Settings;

  /** Draf bentuk lama: belum punya foto maupun tanda tangan. */
  const DRAF_LAMA = {
    draftId: "draf-lama",
    formatVersion: 1,
    revision: 1,
    updatedAt: "2026-11-30T10:00:00.000Z",
    scopeKey: "legacy-student",
    phase: "editing",
    form: {
      step: 3, date: "2026-11-30", durationHours: 1.5, subjects: ["Math"],
      topic: "", topicSearch: "", shortNote: "draf lama", needsWork: "", predictedGrade: "",
      engagementFlags: {}, behaviorTags: [], situasiNote: "",
    },
  } as unknown as CaptureDraft;

  beforeEach(async () => {
    await Promise.all([
      db.settings.clear(), db.captureDrafts.clear(), db.studyNotes.clear(),
      db.raporGrades.clear(), db.followUps.clear(), db.iaeeProjects.clear(),
    ]);
  });

  it("membaca semua tabel lama tanpa menulis satu baris pun", async () => {
    await seedLegacy();
    await db.settings.put(SETTINGS_LAMA);
    await db.captureDrafts.add(DRAF_LAMA);
    await db.auditLog.add({
      id: "ai-lama",
      action: "ai.call",
      entityType: "ai",
      // 1 Desember 00.30 WIB — panggilan yang dulu terhitung ke November.
      timestamp: "2026-11-30T17:30:00.000Z",
      costIdr: 700,
      // sengaja tanpa aiFeature dan estimatedIdr
    } as AuditEntry);

    const sebelum = await snapshotSemua();

    const isi = await ukurPenyimpanan();
    const ringkas = ringkasPenyimpanan({
      tabel: isi.tabel,
      terpakaiByte: 50_000_000,
      kuotaByte: 2_000_000_000,
      lastBackupAt: isi.lastBackupAt,
      driveBackupAt: isi.driveBackupAt,
    });
    const belanja = await ringkasAiSpendBulanIni();

    // Bukti panel benar-benar membaca, bukan gagal diam-diam lalu lolos.
    expect(isi.lastBackupAt).toBeUndefined();
    expect(ringkas.kategori.find((k) => k.jenis === "baris-data")?.jumlah).toBeGreaterThan(0);
    expect(ringkas.backup.hari).toBeNull();
    expect(ringkas.putusan.nada).toBe("danger");
    expect(belanja.bulan).toMatch(/^\d{4}-\d{2}$/);
    // Skema tidak ikut naik: rilis ini tidak menambah tabel atau indeks.
    expect(db.verno).toBe(16);

    expect(await snapshotSemua()).toBe(sebelum);
  });

  it("sidik jari memang bisa berubah — pagar ini bukan pagar kosong", async () => {
    await seedLegacy();
    const sebelum = await snapshotSemua();
    await db.sessions.update(SESSION.id, { shortNote: "berubah" });
    expect(await snapshotSemua()).not.toBe(sebelum);
  });
});
