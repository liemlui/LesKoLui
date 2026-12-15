/**
 * Hook filter + derived rows daftar tagihan — diekstraksi dari TagihanTab.tsx.
 *
 * Semua perhitungan turunan dibungkus useMemo (sebelumnya dihitung ulang pada
 * setiap render). Fungsi murni presentasi diimpor dari lib/invoicePresentation.
 */
import { useMemo, useState } from "react";
import type { MonthlyReport, Payment, Session, Settings, Student } from "../../db/types";
import { billingPolicyOf, reportStatus } from "../../db/types";
import { compareSessionsChronologically, reportPeriodOf } from "../../db/repos";
import { periodLabel, monthLabel } from "../../lib/format";
import { buildBillingMessage, toWaNumber } from "../../lib/waBilling";
import {
  buildManualBillingText, groupPdfPages, invoiceOriginOf, toneForPayment,
} from "../../lib/invoicePresentation";
import type { InvoiceOriginFilter as OriginFilter } from "../../lib/invoicePresentation";

export type InvoiceStatusFilter = "all" | "ready" | "semua" | "unpaid" | "paid";
export type InvoiceOriginFilter = OriginFilter;

export interface BillRow {
  payment: Payment;
  report: MonthlyReport | undefined;
  student: Student | undefined;
  sessions: Session[];
}

export interface WaAllRow {
  payment: Payment;
  student: Student;
  phone: string;
  url: string;
  label: string;
}

/** Hasil resolusi deep-link `studentId` + `reportId` untuk tab Tagihan. */
export type FokusTagihan =
  | { jenis: "murid"; studentId: string; studentName: string; reportId: string }
  | { jenis: "paket" }
  | { jenis: "manual" }
  | { jenis: "tanpa" };

/**
 * Menentukan jenis fokus dari URL. Hanya murid bulanan (termasuk data lama
 * tanpa `billingPolicy`) yang memakai saringan murid; paket dan manual
 * diurus jalur lamanya masing-masing sehingga tidak boleh disaring di sini.
 */
export function tentukanFokusTagihan(
  students: readonly Student[],
  requestedStudentId: string,
  requestedReportId = "",
): FokusTagihan {
  if (!requestedStudentId) return { jenis: "tanpa" };
  const student = students.find((row) => row.id === requestedStudentId);
  if (!student) return { jenis: "tanpa" };
  switch (billingPolicyOf(student)) {
    case "session_count":
      return { jenis: "paket" };
    case "manual":
      return { jenis: "manual" };
    case "monthly":
      return {
        jenis: "murid",
        studentId: student.id,
        studentName: student.name,
        reportId: requestedReportId,
      };
    default:
      return { jenis: "tanpa" };
  }
}

export type TargetFokusLaporan =
  | { jenis: "invoice"; paymentId: string }
  | { jenis: "siap-ditagih"; reportId: string };

/**
 * Mencari target fokus `reportId` di antara baris invoice (status apa pun)
 * atau baris laporan final yang belum punya invoice. `null` bila keduanya
 * tidak ada sehingga pemanggil tidak menyorot apa pun.
 */
export function targetFokusLaporan(
  billRows: readonly Pick<BillRow, "payment">[],
  reportId: string,
  readyReportIds: readonly string[] = [],
): TargetFokusLaporan | null {
  if (!reportId) return null;
  const invoice = billRows.find((row) => row.payment.reportId === reportId);
  if (invoice) return { jenis: "invoice", paymentId: invoice.payment.id };
  if (readyReportIds.includes(reportId)) return { jenis: "siap-ditagih", reportId };
  return null;
}

/** Predikat saringan murid. Tanpa id saringan, semua baris lolos. */
export function lolosFilterMurid(studentId: string | undefined, studentFilterId?: string): boolean {
  return !studentFilterId || studentId === studentFilterId;
}

/** Menyaring baris ber-payment milik satu murid; tanpa id semua baris lolos. */
export function saringBarisMurid<T extends { payment: Pick<Payment, "studentId"> }>(
  rows: readonly T[],
  studentFilterId?: string,
): T[] {
  return rows.filter((row) => lolosFilterMurid(row.payment.studentId, studentFilterId));
}

interface UseInvoiceFiltersArgs {
  payments: Payment[];
  students: Student[];
  reports: MonthlyReport[];
  /** Semua sesi billable lintas bulan — resolusi invoice legacy non-laporan. */
  allBillableSessions: Session[] | undefined;
  settings: Settings;
  allReportSessions: Map<string, Session> | undefined;
  itemsPerPdfPage?: number;
  /**
   * Deep-link murid (`?studentId=`): saring baris daftar tagihan dan laporan
   * siap-ditagih. `totals`/`allPayments` tetap global — angka uang tidak berubah.
   */
  studentFilterId?: string;
}

export function useInvoiceFilters({
  payments, students, reports, allBillableSessions, settings, allReportSessions,
  itemsPerPdfPage = 5, studentFilterId,
}: UseInvoiceFiltersArgs) {
  // Default ke "unpaid": daftar tagihan yang menuntut tindakan adalah tampilan
  // paling berguna, dan sebagian besar invoice biasanya sudah lunas.
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<InvoiceStatusFilter>("unpaid");
  const [invoiceOriginFilter, setInvoiceOriginFilter] = useState<InvoiceOriginFilter>("semua");
  const [searchText, setSearchText] = useState("");


  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  // Daftar flat lintas bulan: semua invoice ikut dihitung, bukan hanya bulan terpilih.
  const allPayments = payments;

  const totals = useMemo(() => {
    const paidPayments = allPayments.filter((p) => p.status === "PAID");
    const unpaidPayments = allPayments.filter((p) => p.status === "UNPAID");
    const totalBilled = allPayments.reduce((s, p) => s + p.totalCost, 0);
    const totalPaid = paidPayments.reduce((s, p) => s + p.totalCost, 0);
    return {
      totalBilled,
      totalPaid,
      totalUnpaid: totalBilled - totalPaid,
      paidCount: paidPayments.length,
      unpaidCount: unpaidPayments.length,
      collectionRate: totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0,
    };
  }, [allPayments]);

  // Distribusi umur piutang lintas bulan hidup di `TagihanTab.tsx` (`agingRows`),
  // yang menghitungnya dari `billRows` — ringkasan di sini dulu dihitung dua kali
  // dan tidak pernah dibaca siapa pun; dibuang 2026-10-05.

  const billRows = useMemo<BillRow[]>(() => saringBarisMurid(allPayments
    .map((p) => {
      const linkedReport = p.reportId ? reports.find((report) => report.id === p.reportId) : undefined;
      return {
        payment: p,
        report: linkedReport,
        student: studentMap.get(p.studentId),
        sessions: linkedReport
          ? linkedReport.sessionIds
              .map((id) => allReportSessions?.get(id))
              .filter((s): s is Session => Boolean(s))
          : p.source === "manual"
            ? []
            : (allBillableSessions ?? [])
                .filter((s) => s.studentId === p.studentId && s.date.slice(0, 7) === p.month)
                .sort(compareSessionsChronologically),
      };
    })
    .sort((a, b) => b.payment.totalCost - a.payment.totalCost), studentFilterId),
  [allPayments, reports, studentMap, allReportSessions, allBillableSessions, studentFilterId]);

  const filteredBillRows = useMemo(() => billRows.filter((row) => {
    const statusMatches = invoiceStatusFilter === "all" || invoiceStatusFilter === "semua"
      ? true
      : invoiceStatusFilter === "ready"
        ? false
        : invoiceStatusFilter === "paid"
          ? row.payment.status === "PAID"
          : row.payment.status === "UNPAID";
    const originMatches = invoiceOriginFilter === "semua"
      || invoiceOriginOf(row.payment, row.report) === invoiceOriginFilter;
    const query = searchText.trim().toLowerCase();
    const searchMatches = query === ""
      || (row.student?.name ?? "").toLowerCase().includes(query);
    return statusMatches && originMatches && searchMatches;
  }), [billRows, invoiceStatusFilter, invoiceOriginFilter, searchText]);

  const filteredPayments = useMemo(
    () => filteredBillRows.map((row) => row.payment),
    [filteredBillRows],
  );
  const pdfPageGroups = useMemo(
    () => groupPdfPages(filteredPayments, itemsPerPdfPage),
    [filteredPayments, itemsPerPdfPage],
  );

  // Laporan final siap ditagih (belum punya invoice) — lintas bulan, terlama dulu.
  const readyReportRows = useMemo(() => reports
    .filter((report) => (
      lolosFilterMurid(report.studentId, studentFilterId)
      && reportStatus(report) === "confirmed"
      && report.totalCost > 0
      && report.billingMode !== "session_count"
      && !payments.some((payment) => payment.reportId === report.id)
    ))
    .map((report) => ({ report, student: studentMap.get(report.studentId) }))
    .sort((a, b) => reportPeriodOf(a.report).periodStart.localeCompare(reportPeriodOf(b.report).periodStart)),
  [reports, payments, studentMap, studentFilterId]);

  const showReadySections = invoiceStatusFilter === "all" || invoiceStatusFilter === "semua" || invoiceStatusFilter === "ready";

  // ── Daftar Tagihan WA (semua unpaid dengan nomor HP tercatat) ──
  const waAllRows = useMemo<WaAllRow[]>(() => payments
    .filter((p) => p.status === "UNPAID")
    .map((p) => {
      const student = studentMap.get(p.studentId);
      if (!student) return null;
      const phone = student.parentContact?.phone ? toWaNumber(student.parentContact.phone) : "";
      if (!phone) return null;
      const report = p.reportId ? reports.find((r) => r.id === p.reportId) : undefined;
      const sessions = report
        ? report.sessionIds.map((id) => allReportSessions?.get(id)).filter((s): s is Session => Boolean(s))
        : p.source === "manual"
          ? []
          : (allBillableSessions ?? [])
              .filter((s) => s.studentId === p.studentId && s.date.slice(0, 7) === p.month)
              .sort(compareSessionsChronologically);
      const periodLbl = p.periodStart && p.periodEnd ? periodLabel(p.periodStart, p.periodEnd) : "";
      const text = p.source === "manual" && !p.reportId
        ? buildManualBillingText(student, p, settings)
        : buildBillingMessage({
            student,
            sessions,
            month: p.month,
            settings,
            amountOverride: p.totalCost,
            period: p.periodStart && p.periodEnd ? { start: p.periodStart, end: p.periodEnd } : undefined,
            periodLabelText: periodLbl || undefined,
            tone: toneForPayment(p),
          }).text;
      return {
        payment: p,
        student,
        phone,
        url: `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
        label: `${student.name} · ${periodLbl || monthLabel(p.month)}`,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null),
  [payments, studentMap, reports, allReportSessions, allBillableSessions, settings]);

  return {
    // filter state
    invoiceStatusFilter,
    setInvoiceStatusFilter,
    invoiceOriginFilter,
    setInvoiceOriginFilter,
    searchText,
    setSearchText,
    // derived
    studentMap,
    allPayments,
    totals,
    billRows,
    filteredBillRows,
    filteredPayments,
    pdfPageGroups,
    readyReportRows,
    showReadySections,
    waAllRows,
  };
}
