import { beforeEach, describe, expect, it } from "vitest";
import { validateBackupData } from "../lib/backupValidation";
import { db } from "../db/db";
import { BACKUP_TABLES, importBackup, inspectBackup } from "../lib/backup";
import { encryptJson } from "../lib/crypto";

const PASS = "kunci-validasi-test";

type BackupData = Record<string, Record<string, unknown>[]>;

function emptyData(): BackupData {
  return Object.fromEntries(
    BACKUP_TABLES.map((t) => [t, []]),
  ) as unknown as BackupData;
}

/** Hapus semua data domain antar tes agar importBackup integrasi tidak terpengaruh data sebelumnya. */
beforeEach(async () => {
  await db.transaction("rw", [
    db.students, db.sessions, db.reports, db.payments, db.settings,
    db.raporGrades, db.followUps, db.expenses, db.iaeeProjects,
    db.auditLog, db.studyNotes,
  ], async () => {
    await Promise.all([
      db.students.clear(), db.sessions.clear(), db.reports.clear(), db.payments.clear(), db.settings.clear(),
      db.raporGrades.clear(), db.followUps.clear(), db.expenses.clear(), db.iaeeProjects.clear(),
      db.auditLog.clear(), db.studyNotes.clear(),
    ]);
  });
});

// ── Student validation ────────────────────────────────────────────
// ── Student validation ────────────────────────────────────────────

describe("validateBackupData students", () => {
  it("accepts a valid student", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Alya", level: "IBDP", subjects: ["Physics"],
      parentContact: { name: "Bunda", phone: "08123456789" }, hourlyRate: 250_000,
      active: true, enrolledAt: "2026-01-01",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects missing name", () => {
    const data = emptyData();
    data.students = [{ id: "s1", hourlyRate: 100_000 }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("name wajib"))).toBe(true);
  });

  it("rejects unknown level", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "KULIAH", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("level tidak dikenal"))).toBe(true);
  });

  it("menerima semua jenjang murid yang dikenal (audit P0 T-07)", () => {
    // Daftar ini WAJIB sejalan dengan `Level` di db/types.ts. Sebelum P0,
    // backup yang memuat murid IGCSE/O Level/A Level/AP/SMP/SMA DITOLAK saat
    // restore karena STUDENT_LEVELS hanya berisi MYP/IBDP/UNIV.
    for (const level of ["MYP", "IBDP", "IGCSE", "O Level", "A Level", "AP", "Lower Secondary", "SMP", "SMA", "UNIV"]) {
      const data = emptyData();
      data.students = [{
        id: "s1", name: "Test", level, subjects: [],
        parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
      }];
      const result = validateBackupData(data, db.verno);
      expect(
        result.errors.some((e) => e.message.includes("level tidak dikenal")),
        `jenjang "${level}" ditolak padahal ada di tipe Level`,
      ).toBe(false);
    }
  });

  it("rejects invalid parentContact", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "MYP", subjects: [],
      parentContact: "invalid", hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("parentContact harus berupa objek"))).toBe(true);
  });

  it("rejects negative hourlyRate", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "MYP", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: -1, active: true, enrolledAt: "2026-01-01",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("tidak boleh negatif"))).toBe(true);
  });

  it("rejects invalid enrolledAt date", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "MYP", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "not-a-date",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("harus format YYYY-MM-DD"))).toBe(true);
  });

  it("tidak memperingatkan field sah murid sebagai 'Field ekstra' — regresi 2026-12-11", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "MYP", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
      curriculum: "Cambridge Lower Secondary", grade: "Stage 7", school: "SMA Tunas",
      studentPhone: "0812", billingSessionCount: 8,
      notes: "Suka les sore", pendingBillingPolicy: "manual",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.filter((w) => w.message.includes("Field ekstra"))).toEqual([]);
  });

  it("tidak memperingatkan notes dan pendingBillingPolicy (nilai sah monthly/manual) sebagai 'Field ekstra'", () => {
    for (const pending of ["monthly", "manual"]) {
      const data = emptyData();
      data.students = [{
        id: "s1", name: "Test", level: "MYP", subjects: [],
        parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
        notes: "Catatan murid", pendingBillingPolicy: pending,
      }];
      const result = validateBackupData(data, db.verno);
      expect(result.valid).toBe(true);
      expect(
        result.warnings.filter((w) => w.message.includes("Field ekstra")),
        `pendingBillingPolicy "${pending}" memunculkan peringatan palsu`,
      ).toEqual([]);
    }
  });

  it("warns about extra fields on student", () => {
    const data = emptyData();
    data.students = [{
      id: "s1", name: "Test", level: "MYP", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: 100_000, active: true, enrolledAt: "2026-01-01",
      unknownField: "something",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.message.includes("Field ekstra"))).toBe(true);
  });
});
// ── Session validation ────────────────────────────────────────────

describe("validateBackupData sessions", () => {
  it("rejects missing studentId", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.sessions = [{ id: "ses1", date: "2026-07-20", durationHours: 1, subjects: ["Math"], status: "DONE", rateSnapshot: 100_000, cost: 100_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("studentId wajib"))).toBe(true);
  });

  it("rejects invalid status", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.sessions = [{ id: "ses1", studentId: "s1", date: "2026-07-20", durationHours: 1, subjects: ["Math"], status: "INVALID", rateSnapshot: 100_000, cost: 100_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("status tidak dikenal"))).toBe(true);
  });

  it("rejects infinite cost", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.sessions = [{ id: "ses1", studentId: "s1", date: "2026-07-20", durationHours: 1, subjects: ["Math"], status: "DONE", rateSnapshot: 100_000, cost: Infinity, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("angka finite"))).toBe(true);
  });

  it("rejects a string amount and reports the exact location", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.sessions = [{
      id: "ses1", studentId: "s1", date: "2026-07-20", durationHours: 1, subjects: ["Math"],
      status: "DONE", rateSnapshot: 100_000, cost: "100000",
      createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    const error = result.errors.find((e) => e.field === "cost");
    expect(error).toMatchObject({ table: "sessions", rowId: "ses1", field: "cost" });
    expect(error?.message).toContain("sessions.ses1.cost");
  });
});
// ── Settings validation ───────────────────────────────────────────

describe("validateBackupData settings", () => {
  it("rejects more than one settings row", () => {
    const data = emptyData();
    data.settings = [
      { id: "app", tutorProfile: { name: "T", phone: "0" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "x" }, templatePref: {} },
      { id: "app", tutorProfile: { name: "T2", phone: "0" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "x" }, templatePref: {} },
    ];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("maksimal 1"))).toBe(true);
  });

  it("rejects wrong settings id", () => {
    const data = emptyData();
    data.settings = [{ id: "not-app", tutorProfile: { name: "T", phone: "0" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "x" }, templatePref: {} }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes('id harus "app"'))).toBe(true);
  });

  it("warns when settings is empty", () => {
    const data = emptyData();
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.message.includes("Settings kosong"))).toBe(true);
  });

  it("rejects non-boolean ai.enabled", () => {
    const data = emptyData();
    data.settings = [{ id: "app", tutorProfile: { name: "T", phone: "0" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: "yes", model: "x" }, templatePref: {} }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("ai.enabled harus boolean"))).toBe(true);
  });
});
// ── Schema version validation ──────────────────────────────────────

describe("validateBackupData schema version", () => {
  it("rejects schema version higher than current", () => {
    const data = emptyData();
    const result = validateBackupData(data, db.verno + 1);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("lebih baru"))).toBe(true);
  });

  it("rejects non-integer schema version", () => {
    const data = emptyData();
    const result = validateBackupData(data, 1.5);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("integer positif"))).toBe(true);
  });

  it("accepts matching or lower schema version", () => {
    const data = emptyData();
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
  });
});
// ── Dates validation ──────────────────────────────────────────────

describe("validateBackupData dates", () => {
  it("reports periodStart > periodEnd", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.reports = [{
      id: "r1", studentId: "s1", periodStart: "2026-07-31", periodEnd: "2026-07-01",
      sessionIds: [], templateKey: { themeId: "x", layoutId: "y" }, summaryText: "",
      totalHours: 1, totalCost: 1, createdAt: "2026-07-20T08:00:00Z",
    }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("periodStart"))).toBe(true);
  });

  it("rejects invalid month (13)", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.sessions = [{ id: "ses1", studentId: "s1", date: "2026-13-01", durationHours: 1, subjects: [], status: "DONE", rateSnapshot: 1, cost: 1, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("bulan harus 01-12"))).toBe(true);
  });
});
// ── Payment validation ───────────────────────────────────────────

function paymentStudent() {
  return {
    id: "s1", name: "A", level: "MYP", subjects: [],
    parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01",
  };
}

function validPaymentRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "p1", studentId: "s1", month: "2026-06", totalCost: 150_000, status: "PAID",
    source: "auto", paidAt: "2026-06-15", createdAt: "2026-06-01T08:00:00.000Z",
    periodStart: "2026-06-01", periodEnd: "2026-06-30", reportId: "r1",
    ...overrides,
  };
}

function paymentDataWith(overrides: Record<string, unknown> = {}): BackupData {
  const data = emptyData();
  data.students = [paymentStudent()];
  data.reports = [{
    id: "r1", studentId: "s1", month: "2026-06", periodStart: "2026-06-01", periodEnd: "2026-06-30",
    status: "confirmed", sessionIds: [], templateKey: { themeId: "blue", layoutId: "cards" },
    summaryText: "", totalHours: 1, totalCost: 150_000, createdAt: "2026-06-30T00:00:00.000Z",
  }];
  data.payments = [validPaymentRow(overrides)];
  return data;
}

describe("validateBackupData payments", () => {
  it("menerima pembayaran sah lengkap dengan paidAt tanggal biasa", () => {
    const result = validateBackupData(paymentDataWith(), db.verno);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("menerima paidAt berupa timestamp ISO", () => {
    const result = validateBackupData(
      paymentDataWith({ paidAt: "2026-06-30T10:00:00.000Z" }),
      db.verno,
    );
    expect(result.errors.filter((e) => e.field === "paidAt")).toEqual([]);
  });

  it("menolak month yang tidak sah", () => {
    for (const month of ["2026-13", "2026-1"]) {
      const result = validateBackupData(paymentDataWith({ month }), db.verno);
      expect(result.valid).toBe(false);
      const error = result.errors.find((e) => e.table === "payments" && e.field === "month");
      expect(error?.message).toContain("payments.p1.month");
      expect(error?.message).toMatch(month === "2026-13" ? /01-12/ : /YYYY-MM/);
    }
  });

  it("menolak paidAt yang bukan tanggal", () => {
    const result = validateBackupData(paymentDataWith({ paidAt: "bukan-tanggal" }), db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === "paidAt" && e.message.includes("payments.p1.paidAt"))).toBe(true);
  });

  it("menolak createdAt yang bukan tanggal", () => {
    const result = validateBackupData(paymentDataWith({ createdAt: "bukan-tanggal" }), db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === "createdAt" && e.message.includes("payments.p1.createdAt"))).toBe(true);
  });

  it("menolak periodStart/periodEnd terbalik", () => {
    const result = validateBackupData(
      paymentDataWith({ periodStart: "2026-06-30", periodEnd: "2026-06-01" }),
      db.verno,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === "periodStart" && e.message.includes("periodStart"))).toBe(true);
  });

  it("menolak periodStart/periodEnd yang bukan tanggal YYYY-MM-DD", () => {
    const result = validateBackupData(
      paymentDataWith({ periodStart: "2026-06-01T00:00:00.000Z" }),
      db.verno,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === "periodStart" && e.message.includes("YYYY-MM-DD"))).toBe(true);
  });

  it("menolak reportId kosong", () => {
    const result = validateBackupData(paymentDataWith({ reportId: "" }), db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === "reportId" && e.message.includes("payments.p1.reportId"))).toBe(true);
  });

  it("menolak pembayaran tanpa status", () => {
    const data = paymentDataWith();
    delete data.payments[0].status;
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.table === "payments" && e.field === "status")).toBe(true);
  });

  it("menolak status laporan yang tidak dikenal", () => {
    const data = paymentDataWith();
    data.reports[0].status = "banana";
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.table === "reports" && e.field === "status")).toBe(true);
  });

  it("memberi peringatan untuk tagihan yang reportId-nya tidak ada (yatim)", () => {
    const result = validateBackupData(paymentDataWith({ reportId: "tidak-ada" }), db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.table === "payments" && w.field === "reportId")).toBe(true);
  });
});

// ── Cross-table relations ─────────────────────────────────────────

describe("validateBackupData relations", () => {
  it("rejects session referencing non-existent student", () => {
    const data = emptyData();
    data.sessions = [{ id: "ses1", studentId: "ghost", date: "2026-07-20", durationHours: 1, subjects: [], status: "DONE", rateSnapshot: 1, cost: 1, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("murid ghost yang tidak ada"))).toBe(true);
  });

  it("rejects report and payment pointing to different students", () => {
    const data = emptyData();
    data.students = [
      { id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" },
      { id: "s2", name: "B", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" },
    ];
    data.reports = [{ id: "r1", studentId: "s1", periodStart: "2026-07-01", periodEnd: "2026-07-31", sessionIds: [], templateKey: { themeId: "x", layoutId: "y" }, summaryText: "", totalHours: 1, totalCost: 1, createdAt: "2026-07-20T08:00:00Z" }];
    data.payments = [{ id: "p1", studentId: "s2", reportId: "r1", month: "2026-07", totalCost: 1, status: "UNPAID" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("murid berbeda"))).toBe(true);
  });

  it("warns about orphaned expense studentId", () => {
    const data = emptyData();
    data.expenses = [{ id: "e1", date: "2026-07-20", category: "buku", description: "Buku", amount: 50_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z", studentId: "ghost" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.message.includes("expenses"))).toBe(true);
  });

  it("warns about orphaned sourceSessionId in followUp", () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.followUps = [{ id: "f1", studentId: "s1", type: "other", text: "Catatan", createdAt: "2026-07-20T08:00:00Z", sourceSessionId: "ghost-session" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.message.includes("sourceSessionId"))).toBe(true);
  });
});
// ── Integration with inspectBackup / importBackup ─────────────────

describe("backup validation integration", () => {
  it("inspectBackup returns warnings for orphaned expense", async () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.expenses = [{ id: "e1", date: "2026-07-20", category: "buku", description: "Buku", amount: 50_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z", studentId: "orphan" }];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data[t].length]));
    const blob = await encryptJson({
      version: 2, exportedAt: "2026-09-05T00:00:00.000Z",
      schema: { databaseVersion: db.verno, tableCounts }, data,
    }, PASS);

    const summary = await inspectBackup(blob, PASS);
    expect(summary.warnings.length).toBeGreaterThan(0);
    expect(summary.warnings.some((w) => w.message.includes("expenses"))).toBe(true);
  });

  it("importBackup calls onValidationWarnings when warnings exist", async () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.expenses = [{ id: "e1", date: "2026-07-20", category: "buku", description: "Buku", amount: 50_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z", studentId: "orphan" }];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data[t].length]));
    const blob = await encryptJson({
      version: 2, exportedAt: "2026-09-05T00:00:00.000Z",
      schema: { databaseVersion: db.verno, tableCounts }, data,
    }, PASS);

    let called = false;
    await importBackup(blob, PASS, {
      onPreRestoreBackup: () => undefined,
      onValidationWarnings: (warnings) => {
        called = true;
        expect(warnings.length).toBeGreaterThan(0);
        return true;
      },
    });
    expect(called).toBe(true);
  });

  it("importBackup aborts when onValidationWarnings returns false", async () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.expenses = [{ id: "e1", date: "2026-07-20", category: "buku", description: "Buku", amount: 50_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z", studentId: "orphan" }];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data[t].length]));
    const blob = await encryptJson({
      version: 2, exportedAt: "2026-09-05T00:00:00.000Z",
      schema: { databaseVersion: db.verno, tableCounts }, data,
    }, PASS);

    await expect(importBackup(blob, PASS, {
      onPreRestoreBackup: () => undefined,
      onValidationWarnings: () => false,
    })).rejects.toThrow("dibatalkan oleh pengguna");
  });

  it("importBackup without onValidationWarnings proceeds with warnings silently", async () => {
    const data = emptyData();
    data.students = [{ id: "s1", name: "A", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-01-01" }];
    data.expenses = [{ id: "e1", date: "2026-07-20", category: "buku", description: "Buku", amount: 50_000, createdAt: "2026-07-20T08:00:00Z", updatedAt: "2026-07-20T08:00:00Z", studentId: "orphan" }];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data[t].length]));
    const blob = await encryptJson({
      version: 2, exportedAt: "2026-09-05T00:00:00.000Z",
      schema: { databaseVersion: db.verno, tableCounts }, data,
    }, PASS);

    const result = await importBackup(blob, PASS, { onPreRestoreBackup: () => undefined });
    expect(result.restored.warnings.length).toBeGreaterThan(0);
  });
});

// ── Unknown table rejection ───────────────────────────────────────

describe("validateBackupData unknown tables", () => {
  it("rejects unknown table", () => {
    const data = emptyData() as Record<string, Record<string, unknown>[]>;
    data.myCustomTable = [{ id: "1" }];
    const result = validateBackupData(data, db.verno);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes("tabel tidak dikenal"))).toBe(true);
  });
});