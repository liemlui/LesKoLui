import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router-dom";
import {
  listAllBillableSessions, listAllReports, listPayments,
  listSessionCountBillingProgress, listStudents,
} from "../../db/repos";
import { buildTagihanRows } from "../../lib/financeRows";
import { buildReportPipelineHealth } from "../../lib/reportPipelineHealth";
import { monthLabel, todayWIB } from "../../lib/format";
import StatTile from "../../components/ui/StatTile";
import MaskedMoney from "../../components/ui/MaskedMoney";

function monthText(month: string): string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? monthLabel(month) : "tanpa bulan";
}

/**
 * Cockpit siklus laporan (RENCANA-COCKPIT item C).
 *
 * Menampilkan empat antrean — laporan draf, laporan final tanpa PDF, baris
 * belum ditagih, dan tagihan yatim — beserta satu daftar item dan tautan ke
 * layar yang menangani. Tidak ada tombol aksi baru dan tidak ada nominal yang
 * dihitung ulang: nominal berasal dari `BarisTagihan`/`MonthlyReport`/`Payment`
 * yang sudah dihitung sumbernya, lalu ditampilkan lewat `MaskedMoney`.
 */
export default function ReportPipelinePanel({ month }: { month: string }) {
  const data = useLiveQuery(async () => {
    const [payments, students, reports, packages, sessions] = await Promise.all([
      listPayments(),
      listStudents(),
      listAllReports(),
      listSessionCountBillingProgress(),
      listAllBillableSessions(),
    ]);
    return { payments, students, reports, packages, sessions };
  }, []);
  const today = todayWIB();

  const rows = useMemo(() => (data ? buildTagihanRows({
    payments: data.payments,
    students: data.students,
    reports: data.reports,
    packages: data.packages,
    hariIni: today,
  }) : []), [data, today]);

  const health = useMemo(() => (data ? buildReportPipelineHealth({
    month: month || today.slice(0, 7),
    rows,
    reports: data.reports,
    payments: data.payments,
    sessions: data.sessions,
    students: data.students,
    today,
  }) : undefined), [data, rows, month, today]);

  if (!health) {
    return (
      <section aria-labelledby="report-pipeline-title" className="rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] p-4 shadow-sm">
        <h2 id="report-pipeline-title" className="text-sm font-semibold text-[var(--ink-strong)]">Siklus laporan</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Memuat antrean siklus laporan…</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="report-pipeline-title" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] p-4 shadow-sm">
      <div>
        <h2 id="report-pipeline-title" className="text-sm font-semibold text-[var(--ink-strong)]">Siklus laporan</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
          Empat antrean dari laporan sampai uang masuk. Nominal mengikuti kunci uang yang sudah ada.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Laporan draf" value={health.counts.draftReports} hint="belum difinalkan" />
        <StatTile label="Final tanpa PDF" value={health.counts.finalWithoutPdf} hint="belum ditandai dibagikan" />
        <StatTile label="Belum ditagih" value={health.counts.readyToBill} hint="laporan/paket siap diterbitkan" />
        <StatTile label="Tagihan yatim" value={health.counts.orphanInvoices} hint="laporannya tidak ada" />
      </div>

      <p className="text-xs font-medium leading-relaxed text-[var(--ink-strong)]">{health.decision}</p>

      {health.items.length > 0 && (
        <ul className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
          {health.items.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--ink-strong)]">{item.studentName}</p>
                <p className="mt-0.5 text-xs leading-snug text-[var(--ink-muted)]">
                  {monthText(item.month)} · {item.label}
                  {item.detail ? ` · ${item.detail}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">{item.ageDays} hari</span>
                {item.amount !== undefined && (
                  <MaskedMoney amount={item.amount} className="text-sm font-bold text-[var(--ink-strong)]" />
                )}
                <Link
                  to={item.href}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-brand)] px-2.5 text-xs font-semibold text-[var(--ink-brand)] transition-colors hover:bg-[var(--brand-tint)]"
                >
                  Buka
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
