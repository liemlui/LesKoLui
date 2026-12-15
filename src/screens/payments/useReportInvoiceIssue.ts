import { useCallback, useReducer, useRef, useState } from "react";
import {
  issueReportInvoice,
  linkUnlinkedInvoiceToReport,
  type InvoiceIssueDecision,
  type IssueReportInvoiceResult,
} from "../../db/repos";
import type { Payment } from "../../db/types";

/**
 * Satu jalur penerbitan tagihan dari laporan untuk layar Laporan dan
 * Keuangan → Tagihan. Kedua layar memakai hook ini supaya status hasil,
 * pesan, dialog keputusan, dan konfirmasi tautan tidak bisa berbeda.
 */

export interface InvoiceDecisionState {
  reportId: string;
  unlinked: Payment[];
}

export interface LinkTargetState {
  payment: Payment;
  reportId: string;
}

export interface ReportInvoiceState {
  decision: InvoiceDecisionState | null;
  linkTarget: LinkTargetState | null;
}

export const initialReportInvoiceState: ReportInvoiceState = {
  decision: null,
  linkTarget: null,
};

export type ReportInvoiceAction =
  | { type: "issue-result"; result: IssueReportInvoiceResult }
  | { type: "ask-link" }
  | { type: "link-succeeded" }
  | { type: "cancel-decision" }
  | { type: "cancel-link" }
  | { type: "reset" };

export const INVOICE_ISSUE_MESSAGES = {
  created: "Tagihan berhasil dibuat dari laporan ini ✓ Cek pembayarannya di Keuangan → Penagihan.",
  covered: "Tidak ada tagihan baru dibuat. Tagihan lama tidak berubah; laporan tetap tanpa tagihan tertaut sampai Anda menautkannya.",
  noValue: "Laporan ini tidak punya nilai tagihan (total 0), jadi tidak ada tagihan yang dibuat.",
  needsDecision: "Ada tagihan manual atau lunas yang belum terhubung. Pilih: sudah tercakup, tautkan, atau buat tagihan terpisah.",
  linkSuccess: "Tagihan lama ditautkan ke laporan ini ✓ Nominal, status, dan periodenya tidak berubah.",
} as const;

/** Pesan konfirmasi tautkan — sama persis dengan perilaku layar Laporan sebelumnya. */
export const LINK_CONFIRM_MESSAGE =
  "Dampaknya: hanya kolom reportId yang diisi. Nominal, status, sumber, periode, dan tanggal bayar tagihan lama TIDAK berubah. "
  + "Setelah tertaut, tagihan ini menjadi tagihan laporan tersebut; laporan tidak lagi muncul sebagai 'siap ditagih', "
  + "dan perbaikan/pemulihan tagihan mengikuti aturan tagihan laporan. "
  + "Bila laporan masih berstatus lama tanpa status final, statusnya akan dimaterialkan menjadi final eksplisit dan dicatat di Riwayat Aktivitas.";

export function reportInvoiceExistingMessage(studentName: string): string {
  return `Tagihan ${studentName} untuk laporan ini sudah ada ✓ Buka Penagihan untuk memeriksanya.`;
}

/** Pemetaan pesan hasil yang identik untuk kedua layar. */
export function reportInvoiceResultMessage(
  result: IssueReportInvoiceResult,
  studentName: string,
): string {
  switch (result.status) {
    case "created":
      return INVOICE_ISSUE_MESSAGES.created;
    case "existing":
      return reportInvoiceExistingMessage(studentName);
    case "covered":
      return INVOICE_ISSUE_MESSAGES.covered;
    case "no-value":
      return INVOICE_ISSUE_MESSAGES.noValue;
    case "needs-decision":
      return INVOICE_ISSUE_MESSAGES.needsDecision;
  }
}

export function reportInvoiceIssueErrorMessage(reason: string): string {
  return `Gagal membuat tagihan: ${reason}`;
}

export function reportInvoiceLinkErrorMessage(reason: string): string {
  return `Gagal menautkan tagihan: ${reason}`;
}

/**
 * Tautkan hanya tersedia bila tepat satu tagihan belum tertaut. Dua tagihan
 * atau lebih tidak punya target tunggal yang aman — tutor harus memilih
 * lewat alur lain, bukan menebak baris mana yang ditautkan.
 */
export function linkTargetForDecision(decision: InvoiceDecisionState | null): LinkTargetState | null {
  if (!decision || decision.unlinked.length !== 1) return null;
  return { payment: decision.unlinked[0], reportId: decision.reportId };
}

/** Permintaan penerbitan untuk pilihan keputusan di dialog (covered/separate). */
export function invoiceIssueRequestForDecision(
  decision: InvoiceDecisionState | null,
  choice: InvoiceIssueDecision,
): { reportId: string; decision: InvoiceIssueDecision } | null {
  if (!decision) return null;
  return { reportId: decision.reportId, decision: choice };
}

/** Transisi state murni — bisa dites tanpa DOM maupun IndexedDB. */
export function reduceReportInvoiceState(
  state: ReportInvoiceState,
  action: ReportInvoiceAction,
): ReportInvoiceState {
  switch (action.type) {
    case "issue-result":
      if (action.result.status === "needs-decision") {
        return {
          ...state,
          decision: { reportId: action.result.reportId, unlinked: action.result.unlinked },
          linkTarget: null,
        };
      }
      return { ...state, decision: null };
    case "ask-link": {
      const target = linkTargetForDecision(state.decision);
      return target ? { ...state, linkTarget: target } : state;
    }
    case "link-succeeded":
      return { ...initialReportInvoiceState };
    case "cancel-decision":
      return { ...state, decision: null, linkTarget: null };
    case "cancel-link":
      return { ...state, linkTarget: null };
    case "reset":
      return { ...initialReportInvoiceState };
  }
}

export interface IssueReportInvoiceActionOptions {
  decision?: InvoiceIssueDecision;
  studentName?: string;
}

export interface UseReportInvoiceIssueOptions {
  setMessage: (message: string) => void;
  /** Opsional: reaksi layar setelah hasil terbit diterima (mis. penyesuaian filter). */
  onResult?: (result: IssueReportInvoiceResult) => void;
}

export function useReportInvoiceIssue(options: UseReportInvoiceIssueOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [state, dispatch] = useReducer(reduceReportInvoiceState, initialReportInvoiceState);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(() => new Set<string>());
  const inFlightRef = useRef<Set<string>>(new Set<string>());
  const studentNamesRef = useRef<Record<string, string>>({});

  const begin = (reportId: string): boolean => {
    if (inFlightRef.current.has(reportId)) return false;
    inFlightRef.current.add(reportId);
    setBusyIds(new Set(inFlightRef.current));
    return true;
  };

  const end = (reportId: string) => {
    inFlightRef.current.delete(reportId);
    setBusyIds(new Set(inFlightRef.current));
  };

  const issue = async (
    reportId: string,
    issueOptions: IssueReportInvoiceActionOptions = {},
  ): Promise<IssueReportInvoiceResult | null> => {
    if (!begin(reportId)) return null;
    const studentName = issueOptions.studentName ?? "murid";
    studentNamesRef.current[reportId] = studentName;
    try {
      const result = await issueReportInvoice(reportId, { decision: issueOptions.decision });
      dispatch({ type: "issue-result", result });
      optionsRef.current.setMessage(reportInvoiceResultMessage(result, studentName));
      optionsRef.current.onResult?.(result);
      return result;
    } catch (e) {
      optionsRef.current.setMessage(reportInvoiceIssueErrorMessage((e as Error).message));
      return null;
    } finally {
      end(reportId);
    }
  };

  const decide = async (choice: InvoiceIssueDecision): Promise<void> => {
    const request = invoiceIssueRequestForDecision(state.decision, choice);
    if (!request) return;
    await issue(request.reportId, {
      decision: request.decision,
      studentName: studentNamesRef.current[request.reportId] ?? "murid",
    });
  };

  const decideCovered = (): Promise<void> => decide("covered");
  const decideSeparate = (): Promise<void> => decide("separate");

  const askLink = () => {
    dispatch({ type: "ask-link" });
  };

  const confirmLink = async (): Promise<void> => {
    const target = state.linkTarget;
    if (!target) return;
    if (!begin(target.reportId)) return;
    try {
      await linkUnlinkedInvoiceToReport(target.payment.id, target.reportId);
      dispatch({ type: "link-succeeded" });
      optionsRef.current.setMessage(INVOICE_ISSUE_MESSAGES.linkSuccess);
    } catch (e) {
      optionsRef.current.setMessage(reportInvoiceLinkErrorMessage((e as Error).message));
    } finally {
      end(target.reportId);
    }
  };

  const cancelDecision = () => {
    dispatch({ type: "cancel-decision" });
  };

  const cancelLink = () => {
    dispatch({ type: "cancel-link" });
  };

  const reset = useCallback(() => {
    dispatch({ type: "reset" });
  }, []);

  return {
    decision: state.decision,
    linkTarget: state.linkTarget,
    busy: busyIds.size > 0,
    isBusy: (reportId: string) => busyIds.has(reportId),
    issue,
    decideCovered,
    decideSeparate,
    askLink,
    confirmLink,
    cancelDecision,
    cancelLink,
    reset,
  };
}
