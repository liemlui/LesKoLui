import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../db/db";
import { BACKUP_TABLES, exportBackup, importBackup, inspectBackup, type BackupProgress } from "../lib/backup";
import { decryptJson, encryptJson } from "../lib/crypto";
import type {
  Expense, FollowUpItem, IaEeProject, MonthlyReport,
  Payment, RaporGrade, Session, Settings, Student, StudyNote,
} from "../db/types";

const PASS = "backup-sangat-aman-2026";

async function clearDomainData(): Promise<void> {
  await db.transaction("rw", [
    db.students, db.sessions, db.reports, db.payments, db.settings,
    db.raporGrades, db.followUps, db.expenses, db.iaeeProjects,
    db.auditLog, db.studyNotes, db.captureDrafts,
  ], async () => {
    await Promise.all([
      db.students.clear(), db.sessions.clear(), db.reports.clear(), db.payments.clear(), db.settings.clear(),
      db.raporGrades.clear(), db.followUps.clear(), db.expenses.clear(), db.iaeeProjects.clear(),
      db.auditLog.clear(), db.studyNotes.clear(), db.captureDrafts.clear(),
    ]);
  });
}

beforeEach(clearDomainData);

async function seedEveryBackupTable(): Promise<void> {
  const now = "2026-07-20T08:00:00.000Z";
  const student: Student = {
    id: "student-1", name: "Alya", level: "IBDP", subjects: ["Physics"],
    parentContact: { name: "Bunda Alya", phone: "08123456789" }, hourlyRate: 250_000,
    active: true, enrolledAt: "2026-01-01", photo: new Blob(["student-photo"], { type: "image/jpeg" }),
  };
  const session: Session = {
    id: "session-1", studentId: student.id, date: "2026-07-20", durationHours: 1.5,
    subjects: ["Physics"], shortNote: "Mekanika", status: "DONE", rateSnapshot: 250_000,
    cost: 375_000, createdAt: now, updatedAt: now,
    photo: new Blob(["session-photo"], { type: "image/webp" }),
    signature: new Blob(["signature"], { type: "image/png" }),
  };
  const report: MonthlyReport = {
    id: "report-1", studentId: student.id, month: "2026-07",
    periodStart: "2026-07-01", periodEnd: "2026-07-31",
    sessionIds: [session.id],
    templateKey: { themeId: "blue", layoutId: "cards" }, summaryText: "Bagus", totalHours: 1.5,
    totalCost: 375_000, createdAt: now,
  };
  const payment: Payment = { id: "payment-1", studentId: student.id, month: "2026-07", totalCost: 375_000, status: "UNPAID" };
  const settings: Settings = {
    id: "app", tutorProfile: { name: "Ko Lui", phone: "0811223344" }, defaultRate: 250_000,
    paymentInfo: "BCA", subjects: ["Physics"], logo: new Blob(["tutor-logo"], { type: "image/png" }),
    ai: { enabled: false, model: "deepseek-v4-flash" }, templatePref: {},
  };
  const rapor: RaporGrade = { id: "rapor-1", studentId: student.id, semester: "2025/2026-S2", grades: [{ subject: "Physics", grade: "7" }], createdAt: now };
  const followUp: FollowUpItem = { id: "followup-1", studentId: student.id, type: "continue-topic", text: "Lanjut mekanika", createdAt: now };
  const expense: Expense = { id: "expense-1", date: "2026-07-20", category: "buku", description: "Buku", amount: 100_000, createdAt: now, updatedAt: now };
  const project: IaEeProject = { id: "project-1", studentId: student.id, type: "IA", subject: "Physics", title: "Eksperimen", milestones: [{ id: "milestone-1", title: "Proposal", status: "pending" }], createdAt: now, updatedAt: now };
  const studyNote: StudyNote = { studentId: student.id, content: "Catatan belajar Alya", updatedAt: now };

  await db.transaction("rw", [
    db.students, db.sessions, db.reports, db.payments, db.settings, db.raporGrades,
    db.followUps, db.expenses, db.iaeeProjects, db.auditLog, db.studyNotes,
  ], async () => {
    await db.students.add(student);
    await db.sessions.add(session);
    await db.reports.add(report);
    await db.payments.add(payment);
    await db.settings.add(settings);
    await db.raporGrades.add(rapor);
    await db.followUps.add(followUp);
    await db.expenses.add(expense);
    await db.iaeeProjects.add(project);
    await db.studyNotes.add(studyNote);
    await db.auditLog.add({ id: "audit-local", action: "month.close", entityType: "data", timestamp: now });
  });
}

describe("backup / restore", () => {
  it("round-trips every domain table and top-level Blob fields", async () => {
    await seedEveryBackupTable();
    await db.captureDrafts.add({
      draftId: "local-draft", formatVersion: 1, revision: 1,
      updatedAt: "2026-07-20T08:00:00.000Z", scopeKey: "student:student-1",
      studentId: "student-1", phase: "editing",
      form: {
        step: 1, date: "2026-07-20", durationHours: 1, subjects: [], topic: "",
        topicSearch: "", shortNote: "lokal", needsWork: "", predictedGrade: "",
        engagementFlags: {}, behaviorTags: [], situasiNote: "",
      },
    });
    const source = await exportBackup(PASS);
    const sourceSummary = await inspectBackup(source, PASS);

    expect(sourceSummary.version).toBe(2);
    for (const count of Object.values(sourceSummary.tableCounts)) expect(count).toBe(1);

    // Simulasikan data lokal baru agar cadangan pre-restore juga diuji.
    await db.students.add({
      id: "student-local", name: "Data lokal", level: "MYP", subjects: [],
      parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2026-07-20",
    });

    let preRestoreBlob: Blob | undefined;
    const result = await importBackup(source, PASS, {
      onPreRestoreBackup: ({ blob }) => { preRestoreBlob = blob; },
    });

    expect(result.restored).toEqual(sourceSummary);
    expect(preRestoreBlob).toBeInstanceOf(Blob);
    await expect(inspectBackup(preRestoreBlob!, PASS)).resolves.toMatchObject({
      tableCounts: { students: 2 },
    });
    await expect(db.students.count()).resolves.toBe(1);
    await expect(db.sessions.count()).resolves.toBe(1);
    await expect(db.reports.count()).resolves.toBe(1);
    await expect(db.payments.count()).resolves.toBe(1);
    await expect(db.settings.count()).resolves.toBe(1);
    await expect(db.raporGrades.count()).resolves.toBe(1);
    await expect(db.followUps.count()).resolves.toBe(1);
    await expect(db.expenses.count()).resolves.toBe(1);
    await expect(db.iaeeProjects.count()).resolves.toBe(1);
    await expect(db.studyNotes.count()).resolves.toBe(1);
    await expect(db.captureDrafts.count()).resolves.toBe(0);

    await expect((await db.students.get("student-1"))!.photo!.text()).resolves.toBe("student-photo");
    await expect((await db.sessions.get("session-1"))!.photo!.text()).resolves.toBe("session-photo");
    await expect((await db.sessions.get("session-1"))!.signature!.text()).resolves.toBe("signature");
    const restoredSettings = await db.settings.get("app");
    await expect(restoredSettings!.logo!.text()).resolves.toBe("tutor-logo");
    expect(restoredSettings!.lastBackupAt).toBe(sourceSummary.exportedAt);

    // auditLog adalah riwayat perangkat ini dan sengaja tidak diganti restore.
    await expect(db.auditLog.count()).resolves.toBe(1);
  }, 30_000);

  it("melaporkan kemajuan ekspor: baca → siapkan media → enkripsi", async () => {
    await seedEveryBackupTable();
    const events: BackupProgress[] = [];
    const blob = await exportBackup(PASS, { onProgress: (p) => events.push(p) });
    expect(blob.size).toBeGreaterThan(0);

    const stages = events.map((e) => e.stage);
    expect(stages[0]).toBe("read");
    expect(stages).toContain("encode-media");
    expect(stages[stages.length - 1]).toBe("encrypt");
    expect(stages.indexOf("read")).toBeLessThan(stages.indexOf("encode-media"));

    const encode = events.filter((e) => e.stage === "encode-media");
    expect(encode.length).toBeGreaterThan(0);
    expect(encode.some((e) => (e.totalBytes ?? 0) > 0)).toBe(true);
    expect(encode[encode.length - 1]).toMatchObject({ fraction: 1 });
    for (const e of events) {
      if (e.fraction !== undefined) {
        expect(e.fraction).toBeGreaterThanOrEqual(0);
        expect(e.fraction).toBeLessThanOrEqual(1);
      }
    }
  }, 30_000);

  it("memakai FileReader untuk media bila tersedia dan menjaga format data URL", async () => {
    await seedEveryBackupTable();
    class FakeFileReader {
      result: string | null = null;
      error: Error | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL(blob: Blob) {
        void blob.arrayBuffer().then((buffer) => {
          const bytes = new Uint8Array(buffer);
          let binary = "";
          for (const byte of bytes) binary += String.fromCharCode(byte);
          const mime = blob.type || "application/octet-stream";
          this.result = `data:${mime};base64,${btoa(binary)}`;
          this.onload?.();
        }, (error: unknown) => {
          this.error = error as Error;
          this.onerror?.();
        });
      }
    }
    vi.stubGlobal("FileReader", FakeFileReader);
    try {
      const source = await exportBackup(PASS);
      const dump = await decryptJson(source, PASS) as {
        data: Record<string, Array<Record<string, { __blob?: string }>>>;
      };
      expect(dump.data.students[0].photo?.__blob).toMatch(/^data:image\/jpeg;base64,/);
      expect(dump.data.sessions[0].signature?.__blob).toMatch(/^data:image\/png;base64,/);
    } finally {
      vi.unstubAllGlobals();
    }
  }, 30_000);

  it("rejects incomplete v2 data before changing current records", async () => {
    await seedEveryBackupTable();
    await db.captureDrafts.add({
      draftId: "preserved-draft", formatVersion: 1, revision: 1,
      updatedAt: "2026-07-20T08:00:00.000Z", scopeKey: "new", phase: "editing",
      form: {
        step: 1, date: "2026-07-20", durationHours: 1, subjects: [], topic: "",
        topicSearch: "", shortNote: "tetap ada", needsWork: "", predictedGrade: "",
        engagementFlags: {}, behaviorTags: [], situasiNote: "",
      },
    });
    const malformed = await encryptJson({
      version: 2,
      exportedAt: "2026-07-20T08:00:00.000Z",
      schema: { databaseVersion: 9, tableCounts: { students: 1 } },
      data: { students: [{ id: "student-malformed" }] },
    }, PASS);

    let preRestoreCalls = 0;
    await expect(importBackup(malformed, PASS, { onPreRestoreBackup: () => { preRestoreCalls += 1; } }))
      .rejects.toThrow("File backup tidak lengkap");
    // Validasi gagal → tidak ada cadangan pra-restore, tidak ada clear/write.
    expect(preRestoreCalls).toBe(0);
    await expect(db.students.count()).resolves.toBe(1);
    await expect(db.sessions.count()).resolves.toBe(1);
    await expect(db.captureDrafts.count()).resolves.toBe(1);
  }, 30_000);

  it("accepts v1 payloads that predate newer domain tables", async () => {
    await seedEveryBackupTable();
    const legacy = await encryptJson({
      version: 1,
      exportedAt: "2025-12-31T00:00:00.000Z",
      data: {
        students: [{ id: "student-legacy", name: "Data Lama", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 1, active: true, enrolledAt: "2025-01-01" }],
        sessions: [],
        reports: [],
        payments: [],
        settings: [{ id: "app", tutorProfile: { name: "Tutor Lama", phone: "0800" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "legacy" }, templatePref: {} }],
      },
    }, PASS);

    await importBackup(legacy, PASS, { onPreRestoreBackup: () => undefined });
    await expect(db.students.get("student-legacy")).resolves.toMatchObject({ name: "Data Lama" });
    await expect(db.expenses.count()).resolves.toBe(0);
    await expect(db.settings.get("app")).resolves.toMatchObject({ lastBackupAt: "2025-12-31T00:00:00.000Z" });
  }, 30_000);

  it("migrates v1 monthly reports and links their legacy payments before restore", async () => {
    const reportId = "report-v1-legacy";
    const legacy = await encryptJson({
      version: 1,
      exportedAt: "2026-01-02T03:04:05.000Z",
      data: {
        students: [{ id: "student-v1", name: "Vina", level: "MYP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 410_000, active: true, enrolledAt: "2025-01-01" }],
        sessions: [],
        reports: [{
          id: reportId, studentId: "student-v1", month: "2025-11", sessionIds: [],
          templateKey: { themeId: "blue", layoutId: "cards" }, summaryText: "Laporan lama",
          totalHours: 2, totalCost: 410_000, createdAt: "2025-12-01T00:00:00.000Z",
        }],
        payments: [{
          id: "payment-v1-legacy", studentId: "student-v1", month: "2025-11",
          totalCost: 399_000, status: "PAID", source: "manual",
          paidAt: "2025-12-02", method: "transfer",
        }],
        settings: [{ id: "app", tutorProfile: { name: "Tutor Lama", phone: "0800" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "legacy" }, templatePref: {} }],
      },
    }, PASS);

    await importBackup(legacy, PASS, { onPreRestoreBackup: () => undefined });

    const { findReportByPeriod, getPaymentByReport, listOverlappingReports } = await import("../db/repos");
    const report = await findReportByPeriod("student-v1", "2025-11-01", "2025-11-30");
    expect(report).toMatchObject({ id: reportId, status: "confirmed" });
    await expect(listOverlappingReports("student-v1", "2025-11-15", "2025-12-01"))
      .resolves.toEqual([expect.objectContaining({ id: reportId })]);
    await expect(getPaymentByReport(reportId)).resolves.toMatchObject({
      id: "payment-v1-legacy",
      reportId,
      periodStart: "2025-11-01",
      periodEnd: "2025-11-30",
      totalCost: 399_000,
      status: "PAID",
      source: "manual",
      paidAt: "2025-12-02",
      method: "transfer",
    });
  }, 30_000);

  it("migrates v2 backups exported from a database older than v11", async () => {
    const data = Object.fromEntries(BACKUP_TABLES.map((table) => [table, []])) as Record<string, Record<string, unknown>[]>;
    data.students = [{ id: "student-v2", name: "Bimo", level: "IBDP", subjects: [], parentContact: { phone: "0800" }, hourlyRate: 500_000, active: true, enrolledAt: "2024-01-01" }];
    data.reports = [{
      id: "report-v2-legacy", studentId: "student-v2", month: "2024-02", sessionIds: [],
      templateKey: { themeId: "blue", layoutId: "cards" }, summaryText: "Sebelum v11",
      totalHours: 1, totalCost: 500_000, createdAt: "2024-03-01T00:00:00.000Z",
    }];
    data.payments = [{
      id: "payment-v2-legacy", studentId: "student-v2", month: "2024-02",
      totalCost: 500_000, status: "UNPAID", source: "auto",
    }];
    data.settings = [{ id: "app", tutorProfile: { name: "Tutor Lama", phone: "0800" }, defaultRate: 1, paymentInfo: "", subjects: [], ai: { enabled: false, model: "legacy" }, templatePref: {} }];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((table) => [table, data[table].length]));
    const legacy = await encryptJson({
      version: 2,
      exportedAt: "2024-03-02T00:00:00.000Z",
      schema: { databaseVersion: 10, tableCounts },
      data,
    }, PASS);

    await importBackup(legacy, PASS, { onPreRestoreBackup: () => undefined });

    const { findReportByPeriod, getPaymentByReport, listOverlappingReports } = await import("../db/repos");
    const restoredReport = await findReportByPeriod("student-v2", "2024-02-01", "2024-02-29");
    expect(restoredReport).toMatchObject({ id: "report-v2-legacy" });
    expect(restoredReport?.status).toBeUndefined();
    await expect(listOverlappingReports("student-v2", "2024-02-29", "2024-02-29"))
      .resolves.toEqual([]);
    await expect(getPaymentByReport("report-v2-legacy")).resolves.toMatchObject({
      id: "payment-v2-legacy",
      reportId: "report-v2-legacy",
      periodStart: "2024-02-01",
      periodEnd: "2024-02-29",
      totalCost: 500_000,
      status: "UNPAID",
      source: "auto",
    });
  }, 30_000);

  it("materializes legacy payment due dates during restore without overwriting an explicit deadline", async () => {
    const data = Object.fromEntries(BACKUP_TABLES.map((table) => [table, []])) as Record<string, Record<string, unknown>[]>;
    data.students = [
      { id: "student-period-end", name: "Siswa A", level: "MYP", subjects: [], parentContact: { phone: "0811" }, hourlyRate: 200_000, active: true, enrolledAt: "2026-01-01" },
      { id: "student-month-end", name: "Siswa B", level: "MYP", subjects: [], parentContact: { phone: "0812" }, hourlyRate: 200_000, active: true, enrolledAt: "2024-01-01" },
      { id: "student-explicit-due", name: "Siswa C", level: "MYP", subjects: [], parentContact: { phone: "0813" }, hourlyRate: 200_000, active: true, enrolledAt: "2026-01-01" },
    ];
    data.payments = [
      {
        id: "payment-period-end", studentId: "student-period-end", month: "2026-06",
        totalCost: 300_000, status: "UNPAID", periodEnd: "2026-06-18",
      },
      {
        id: "payment-month-end", studentId: "student-month-end", month: "2024-02",
        totalCost: 400_000, status: "UNPAID",
      },
      {
        id: "payment-explicit-due", studentId: "student-explicit-due", month: "2026-06",
        totalCost: 500_000, status: "UNPAID", periodEnd: "2026-06-30", dueAt: "2026-07-07",
      },
    ];
    const tableCounts = Object.fromEntries(BACKUP_TABLES.map((table) => [table, data[table].length]));
    const legacy = await encryptJson({
      version: 2,
      exportedAt: "2026-07-20T08:00:00.000Z",
      schema: { databaseVersion: 12, tableCounts },
      data,
    }, PASS);

    await importBackup(legacy, PASS, { onPreRestoreBackup: () => undefined });

    await expect(db.payments.get("payment-period-end")).resolves.toMatchObject({ dueAt: "2026-06-18" });
    await expect(db.payments.get("payment-month-end")).resolves.toMatchObject({ dueAt: "2024-02-29" });
    await expect(db.payments.get("payment-explicit-due")).resolves.toMatchObject({ dueAt: "2026-07-07" });
  }, 30_000);

  it("menerima tabel legacy monthClosings tetapi tetap menolak tabel tak dikenal", async () => {
    await seedEveryBackupTable();
    const source = await exportBackup(PASS);
    const dump = await decryptJson(source, PASS) as { data: Record<string, unknown> };

    // Backup lama masih memuat snapshot Tutup Bulan yang sudah dihapus di v14.
    dump.data.monthClosings = [{ id: "2026-07", month: "2026-07", totalCost: 1 }];
    await importBackup(await encryptJson(dump, PASS), PASS, { onPreRestoreBackup: () => undefined });

    await expect(db.students.get("student-1")).resolves.toMatchObject({ name: "Alya" });
    expect(db.tables.map((table) => table.name)).not.toContain("monthClosings");

    // Pengecualian hanya untuk monthClosings — tabel asing lain tetap ditolak.
    const withUnknown = await decryptJson(await encryptJson(dump, PASS), PASS) as { data: Record<string, unknown> };
    withUnknown.data.kartuNama = [];
    await expect(importBackup(await encryptJson(withUnknown, PASS), PASS, { onPreRestoreBackup: () => undefined }))
      .rejects.toThrow("tabel tidak dikenal");
    await expect(db.students.count()).resolves.toBe(1);
  }, 60_000);

  it("membatalkan penggantian data ketika backup pra-restore gagal", async () => {
    await seedEveryBackupTable();
    const source = await exportBackup(PASS);

    // Enkripsi gagal pada cadangan pra-restore → restore harus batal total.
    const encryptSpy = vi.spyOn(crypto.subtle, "encrypt")
      .mockRejectedValueOnce(new Error("simulated pre-restore failure"));
    let preRestoreCalls = 0;
    await expect(importBackup(source, PASS, { onPreRestoreBackup: () => { preRestoreCalls += 1; } }))
      .rejects.toThrow("Backup sebelum restore gagal");
    encryptSpy.mockRestore();

    expect(preRestoreCalls).toBe(0);
    await expect(db.students.get("student-1")).resolves.toMatchObject({ name: "Alya" });
    await expect(db.sessions.count()).resolves.toBe(1);
    await expect(db.settings.get("app")).resolves.toMatchObject({ tutorProfile: { name: "Ko Lui" } });
  }, 60_000);

  it("membatalkan seluruh penggantian bila bulkAdd gagal di tengah restore", async () => {
    await seedEveryBackupTable();
    await db.captureDrafts.add({
      draftId: "draft-tetap", formatVersion: 1, revision: 1,
      updatedAt: "2026-07-20T08:00:00.000Z", scopeKey: "new", phase: "editing",
      form: {
        step: 1, date: "2026-07-20", durationHours: 1, subjects: [], topic: "",
        topicSearch: "", shortNote: "tetap ada", needsWork: "", predictedGrade: "",
        engagementFlags: {}, behaviorTags: [], situasiNote: "",
      },
    });
    const source = await exportBackup(PASS);

    // `reports` ditulis setelah `students`/`sessions` di transaksi yang sama.
    const bulkAdd = vi.spyOn(db.reports, "bulkAdd").mockRejectedValueOnce(new Error("simulated bulkAdd failure"));
    let preRestoreCalls = 0;
    await expect(importBackup(source, PASS, { onPreRestoreBackup: () => { preRestoreCalls += 1; } }))
      .rejects.toThrow("simulated bulkAdd failure");
    bulkAdd.mockRestore();

    // Cadangan pra-restore memang dibuat, tetapi penggantian datanya di-rollback penuh.
    expect(preRestoreCalls).toBe(1);
    await expect(db.students.count()).resolves.toBe(1);
    await expect(db.sessions.count()).resolves.toBe(1);
    await expect(db.reports.count()).resolves.toBe(1);
    await expect(db.settings.count()).resolves.toBe(1);
    await expect(db.captureDrafts.count()).resolves.toBe(1);
  }, 60_000);
});
