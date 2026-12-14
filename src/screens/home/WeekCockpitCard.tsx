import type { WeekOverview } from "../../lib/weekOverview";

interface Props {
  overview?: WeekOverview;
  loading?: boolean;
}

const SEGMENTS = [
  { key: "done", label: "Selesai", color: "bg-[var(--bg-success-strong)]" },
  { key: "scheduled", label: "Terjadwal", color: "bg-[var(--brand-solid)]" },
  { key: "cancelled", label: "Batal", color: "bg-[var(--bg-subtle)]" },
  { key: "noShow", label: "Tidak hadir", color: "bg-[var(--bg-danger-strong)]" },
] as const;

/**
 * Cockpit mingguan Beranda (RENCANA-COCKPIT item D).
 *
 * Hanya menampilkan jumlah sesi per status, dua angka pekerjaan (sesi selesai
 * tanpa catatan dan tindak lanjut menggantung), serta satu kalimat putusan.
 * Tidak ada nominal dan tidak ada tombol aksi baru.
 */
export default function WeekCockpitCard({ overview, loading = false }: Props) {
  return (
    <section
      aria-labelledby="week-cockpit-title"
      className="mt-3 border-t border-[var(--border)] pt-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="week-cockpit-title" className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
          Minggu ini
        </h2>
        <span className="text-xs text-[var(--ink-muted)]">
          {overview ? `${overview.totalSessions} sesi` : "Memuat"}
        </span>
      </div>

      {loading || !overview ? (
        <p className="mt-2 text-xs text-[var(--ink-muted)]">Memuat ringkasan minggu ini.</p>
      ) : (
        <>
          <div
            className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
            role="img"
            aria-label={overview.counts.done + " selesai, " + overview.counts.scheduled + " terjadwal, " + overview.counts.cancelled + " batal, " + overview.counts.noShow + " tidak hadir"}
          >
            {overview.totalSessions > 0 && SEGMENTS.map((segment) => {
              const value = overview.counts[segment.key];
              if (value === 0) return null;
              return (
                <div
                  key={segment.key}
                  className={segment.color}
                  style={{ width: `${(value / overview.totalSessions) * 100}%` }}
                />
              );
            })}
          </div>

          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
            {SEGMENTS.map((segment) => (
              <li key={segment.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${segment.color}`} />
                  {segment.label}
                </span>
                <span className="font-semibold text-[var(--ink-strong)]">{overview.counts[segment.key]}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
              <p className="text-xs text-[var(--ink-muted)]">Tanpa catatan</p>
              <p className="mt-0.5 text-lg font-bold leading-none text-[var(--ink-strong)]">{overview.doneWithoutNotes}</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
              <p className="text-xs text-[var(--ink-muted)]">Tindak lanjut</p>
              <p className="mt-0.5 text-lg font-bold leading-none text-[var(--ink-strong)]">{overview.pendingFollowUps}</p>
            </div>
          </div>

          <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--ink-strong)]">
            {overview.decision}
          </p>
        </>
      )}
    </section>
  );
}
