// ── Barrel export — re-exports all repo functions ─────────────────
// Import from "../db/repos" as before — no breaking changes.

// Helpers (internal use by other repos)
export { monthRange, timestamp, nowTimeWIB, subtractHoursFromTime, timeToMin } from "./helpers";
export { todayWIB } from "../../lib/format";

// Audit
export { logAudit, listAuditLog } from "./auditRepo";

// Settings
export { getSettings, initSettings, saveSettings } from "./settingsRepo";
export type { SettingsPatch } from "./settingsRepo";
export { applyAiNarrativeBatch } from "./aiRepo";
export type { AiNarrativeUpdate } from "./aiRepo";

// Students + Rapor Grades
export { listStudents, getStudent, createStudent, updateStudent, deleteStudent } from "./studentRepo";
export { studentDeleteSummary } from "./studentRepo";
export type { StudentDeleteSummary } from "./studentRepo";
export { listUnbilledBillableSessions, countUnbilledBillableSessions } from "./studentRepo";
export { listRaporGrades, upsertRaporGrade, deleteRaporGrade } from "./studentRepo";
export type { StudentBillingUpdateOptions } from "./studentRepo";

// Sessions + Scheduling + Photo maintenance + Streak
export {
  sessionCost,
  createSession, createSessionWithCloseoutDraft, markSessionDone,
  markSessionDoneWithCloseoutDraft, updateSession, deleteSession,
  cancelSession, markSessionNoShow, rescheduleSession,
  cancelSessions, listScheduledBetween, purgeCancelledSessions, countCancelledSessions,
  listSessionsByStudent, listSessionsForMonth, listSessionsByStudentMonth,
  listSessionsByStudentRange,
  isBillableSession, compareSessionsChronologically,
  listBillableSessionsForMonth, listBillableSessionsByStudentMonth, listAllBillableSessions,
  listLegacyMonthlyNoShows,
  listBillableSessionsByStudentRange, listInvoiceSessions,
  listScheduledForMonth, listAllSessionsForMonth,
  listAllSessionsForWeek, listDoneSessionsForDate,
  listPastScheduledSessions,
  scheduleSession, scheduleBatch,
  cancelSeriesSessions, updateSeriesSessions,
  findConflicts,
  listScheduledForStudent, listAllUpcomingScheduled,
  recentShortNotes,
  getLastDoneSession, getRecentDoneSessions,
  countSessionPhotos, pruneSessionPhotosBefore,
  shrinkSessionPhotosBefore, photoMaintenanceCutoff,
  ringkasanPerubahanSesi,
} from "./sessionRepo";
export type { CancelMode, EditMode, PhotoShrinkResult, PhotoPruneResult, LegacyMonthlyNoShow } from "./sessionRepo";

// Reports
export {
  getReport, getReportById, upsertReport, createReportForPeriod, listReportsByStudent, listAllReports,
  findReportByPeriod, listOverlappingReports, listConfirmedReportsByStudent,
  confirmReport, discardReport, reportPeriodOf,
  unlockReport,
  frozenReportTotals, reportTotalsDrifted,
} from "./reportRepo";
export type { ReportWrite, UnlockReportOptions, UnlockReportResult } from "./reportRepo";

// Payments + Expenses
export {
  getPayment, createManualPayment, upsertPayment, listPayments, listPaymentsByStudent,
  markPaymentTransferred, markPaymentUnpaid, updatePaymentAmount,
  getPaymentByReport, listPaymentsByReport, syncReportPayment,
  issueReportInvoice, linkUnlinkedInvoiceToReport, correctDuplicateReportInvoice,
  UnlinkedInvoiceDecisionRequired, InvoiceRestoreConfirmationRequired,
  markPaymentTransferredById, markPaymentUnpaidById, updatePaymentAmountById,
  resetInvoiceAmountToAuto,
  listSessionCountBillingProgress, createSessionCountInvoice, billingMonthOptions,
  cancelSessionCountInvoice, getCashSummary,
  cancelReportInvoice, deleteManualPayment, updatePaymentDueAt,
  listInvoiceCancellations, restoreCancelledInvoice, discardInvoiceCancellation,
  listInvoiceSnapshotPoints,
  encodeInvoiceCancelSnapshot, decodeInvoiceCancelSnapshot,
  createExpense, updateExpense, listExpenses, deleteExpense,
  getMonthlyIncomeVsExpense,
} from "./paymentRepo";
export type {
  MonthCashSummary,
  ManualPaymentInput,
  SessionCountBillingProgress,
  SessionCountInvoiceResult,
  CreateSessionCountInvoiceOptions,
  InvoiceCancellation,
  InvoiceSnapshotPoint,
  InvoiceRestoreResult,
  InvoiceRestoreStatus,
  IssueReportInvoiceResult,
  InvoiceIssueDecision,
  InvoiceRestoreConfirmationKind,
} from "./paymentRepo";
export type { ExpenseCategory } from "./paymentRepo";

// IA / EE Projects
export {
  createIaEeProject, listIaEeProjects, deleteIaEeProject, updateIaEeProject,
  addMilestone, updateMilestone, deleteMilestone,
} from "./iaeeRepo";
export type { IaEeProjectPatch } from "./iaeeRepo";
export type { IaEeMilestone } from "./paymentRepo";

// Follow-ups
export { createFollowUp, createFollowUpBatch, listPendingFollowUps, completeFollowUp } from "./followUpRepo";
export type { FollowUpBatchItem, FollowUpType } from "./followUpRepo";

// Study Notes
export { getStudyNote, saveStudyNote, listAllStudyNotes } from "./studyNotesRepo";

// Capture drafts (local device only; intentionally excluded from backup)
export {
  getCaptureDraft, getCaptureDraftByScope, getLatestCaptureDraft, saveCaptureDraft,
  deleteCaptureDraft, deleteCaptureDraftsForStudent, clearCaptureDrafts,
  CaptureDraftConflictError,
} from "./captureDraftRepo";
