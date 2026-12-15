/**
 * Cockpit siklus laporan — empat antrean dari laporan sampai uang masuk.
 *
 * Fungsi murni: tidak mengimpor Dexie, tidak memakai jam sistem, dan tidak
 * menghitung ulang nominal. Nominal yang ditampilkan berasal dari objek yang
 * sudah dihitung sumbernya (`BarisTagihan.amount`, `report.totalCost`,
 * `payment.totalCost`); jumlah baris yang beririsan dengan layar Uang diambil
 * langsung dari `buildFinanceOverview` supaya kedua layar tidak berbeda angka.
 */
import type { BarisTagihan } from "./financeRows";
import type { MonthlyReport, Payment, Session, Student } from "../db/types";
import { reportStatus } from "../db/types";
import { buildFinanceOverview, isFinalReportUnshared, type FinanceOverview } from "./financeOverview";
import { invoiceAgeDays } from "./finance";
import { monthLabel } from "./format";

export type PipelineItemKind =
  | "draft-report"
  | "final-no-pdf"
  | "ready-to-bill"
  | "orphan-invoice";

export interface PipelineItem {
  key: string;
  kind: PipelineItemKind;
  studentId: string;
  studentName: string;
  /** "YYYY-MM"; string kosong bila tidak dapat ditentukan (mis. paket tanpa sesi). */
  month: string;
  /** Umur dalam hari; 0 bila belum lewat atau tanggal tidak terbaca. */
  ageDays: number;
  label: string;
  /** Catatan singkat, mis. status tagihan yatim. */
  detail?: string;
  /** Nominal dari sumber yang sudah menghitungnya; ditampilkan lewat gerbang uang. */
  amount?: number;
  /** Tautan ke layar yang menangani; bukan tombol aksi baru. */
  href: string;
}

export interface ReportPipelineHealth {
  counts: {
    draftReports: number;
    finalWithoutPdf: number;
    readyToBill: number;
    orphanInvoices: number;
  };
  items: PipelineItem[];
  decision: string;
  /** Ringkasan yang sama dengan layar Uang; dipakai tes kesetaraan. */
  overview: Pick<FinanceOverview, "jumlahBelumDitagih" | "laporanBelumDibagikan">;
}

export interface BuildReportPipelineHealthInput {
  month: string;
  rows: readonly BarisTagihan[];
  reports: readonly MonthlyReport[];
  payments: readonly Payment[];
  sessions: readonly Session[];
  students: readonly Pick<Student, "id" | "name">[];
  /** Tanggal acuan YYYY-MM-DD. */
  today: string;
}

const KIND_LABEL: Record<PipelineItemKind, string> = {
  "draft-report": "Laporan draf",
  "final-no-pdf": "Final tanpa PDF",
  "ready-to-bill": "Belum ditagih",
  "orphan-invoice": "Tagihan yatim",
};

const KIND_ORDER: Record<PipelineItemKind, number> = {
  "orphan-invoice": 0,
  "ready-to-bill": 1,
  "final-no-pdf": 2,
  "draft-report": 3,
};

function dayDiff(today: string, date: string | undefined): number {
  if (!date) return 0;
  const ymd = date.slice(0, 10);
  const start = Date.parse(`${ymd}T00:00:00.000Z`);
  const end = Date.parse(`${today.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

function reportAgeDays(report: MonthlyReport, today: string): number {
  return dayDiff(today, report.periodEnd || report.createdAt?.slice(0, 10) || `${report.month}-01`);
}

function reportHref(reportId: string): string {
  return `/report?reportId=${encodeURIComponent(reportId)}`;
}

function billingHref(studentId: string): string {
  return `/payments?tab=tagihan&studentId=${encodeURIComponent(studentId)}`;
}

function safeMonthLabel(month: string): string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? monthLabel(month) : "tanpa bulan";
}

/**
 * Susun kesehatan siklus laporan dari data yang sudah dimuat layar.
 *
 * - `finalWithoutPdf` dan `readyToBill` berasal dari `buildFinanceOverview`,
 *   sehingga jumlahnya sama dengan yang dilihat layar Uang.
 * - `draftReports` memakai `reportStatus()` (laporan lama tanpa status dibaca
 *   final, bukan draf).
 * - `orphanInvoices` adalah Payment ber-`reportId` yang laporannya tidak ada.
 */
export function buildReportPipelineHealth({
  month,
  rows,
  reports,
  payments,
  sessions,
  students,
  today,
}: BuildReportPipelineHealthInput): ReportPipelineHealth {
  const overview = buildFinanceOverview({ month, rows, cash: [], reports });
  const reportById = new Map(reports.map((report) => [report.id, report]));
  const studentById = new Map(students.map((student) => [student.id, student]));
  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const studentName = (id: string) => studentById.get(id)?.name ?? "(dihapus)";

  const items: PipelineItem[] = [];

  for (const report of reports) {
    if (!isFinalReportUnshared(report)) continue;
    items.push({
      key: `final:${report.id}`,
      kind: "final-no-pdf",
      studentId: report.studentId,
      studentName: studentName(report.studentId),
      month: report.month,
      ageDays: reportAgeDays(report, today),
      label: KIND_LABEL["final-no-pdf"],
      amount: report.totalCost,
      href: reportHref(report.id),
    });
  }

  for (const report of reports) {
    if (reportStatus(report) !== "draft") continue;
    items.push({
      key: `draft:${report.id}`,
      kind: "draft-report",
      studentId: report.studentId,
      studentName: studentName(report.studentId),
      month: report.month,
      ageDays: reportAgeDays(report, today),
      label: KIND_LABEL["draft-report"],
      amount: report.totalCost,
      href: reportHref(report.id),
    });
  }

  // Hanya baris `siap-ditagih` (laporan final/paket) yang masuk ready-to-bill.
  // Baris berkeadaan `draf` tidak masuk sini — laporan draf ditangani dari
  // daftar `reports` di atas (kind "draft-report").
  for (const row of rows) {
    if (row.keadaan !== "siap-ditagih") continue;
    const report = row.refs.reportId ? reportById.get(row.refs.reportId) : undefined;
    const sessionDates = (row.refs.sessionIds ?? [])
      .map((id) => sessionById.get(id)?.date)
      .filter((date): date is string => Boolean(date))
      .sort();
    const monthKey = report?.month ?? (sessionDates[0]?.slice(0, 7) || "");
    const ageDate = report
      ? (report.periodEnd || report.createdAt?.slice(0, 10))
      : sessionDates[0];
    items.push({
      key: `ready:${row.key}`,
      kind: "ready-to-bill",
      studentId: row.studentId,
      studentName: row.studentName,
      month: monthKey,
      ageDays: dayDiff(today, ageDate),
      label: KIND_LABEL["ready-to-bill"],
      detail: row.mode,
      amount: row.amount,
      href: report ? reportHref(report.id) : billingHref(row.studentId),
    });
  }

  for (const payment of payments) {
    if (!payment.reportId || reportById.has(payment.reportId)) continue;
    const ageDays = payment.status === "PAID" ? 0 : invoiceAgeDays(payment, today);
    items.push({
      key: `orphan:${payment.id}`,
      kind: "orphan-invoice",
      studentId: payment.studentId,
      studentName: studentName(payment.studentId),
      month: payment.month,
      ageDays,
      label: KIND_LABEL["orphan-invoice"],
      detail: payment.status === "PAID" ? "Lunas · laporan tidak ada" : "Belum dibayar · laporan tidak ada",
      amount: payment.totalCost,
      href: billingHref(payment.studentId),
    });
  }

  items.sort((a, b) =>
    b.ageDays - a.ageDays
    || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    || a.studentName.localeCompare(b.studentName)
    || a.month.localeCompare(b.month)
    || a.key.localeCompare(b.key),
  );

  const counts = {
    draftReports: reports.filter((report) => reportStatus(report) === "draft").length,
    finalWithoutPdf: overview.laporanBelumDibagikan,
    readyToBill: overview.jumlahBelumDitagih,
    orphanInvoices: items.filter((item) => item.kind === "orphan-invoice").length,
  };

  const decision = items.length === 0
    ? "Tidak ada antrean siklus laporan yang menunggu."
    : `${items.length} item menunggu tindakan; tertua ${items[0].ageDays} hari `
      + `(${items[0].studentName}, ${safeMonthLabel(items[0].month)}).`;

  return {
    counts,
    items,
    decision,
    overview: {
      jumlahBelumDitagih: overview.jumlahBelumDitagih,
      laporanBelumDibagikan: overview.laporanBelumDibagikan,
    },
  };
}
