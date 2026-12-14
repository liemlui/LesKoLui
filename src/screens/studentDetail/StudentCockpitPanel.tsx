import type { StudentCockpit } from "../../lib/studentCockpit";
import { LineChart } from "../../components/charts";
import Badge from "../../components/Badge";

interface Props {
  cockpit: StudentCockpit;
  loading?: boolean;
}

const DIRECTION_LABEL: Record<"naik" | "turun" | "sama", string> = {
  naik: "naik",
  turun: "turun",
  sama: "sama",
};

/**
 * Cockpit tab Ringkas murid (RENCANA-COCKPIT item E).
 *
 * Hanya merender hasil `buildStudentCockpit`: skor keterlibatan terakhir
 * beserta penyebutnya, garis enam sesi terakhir, label pemahaman apa adanya,
 * tren nilai, dan status proyek IA/EE. Tidak ada nominal uang dan tidak ada
 * perhitungan baru di komponen.
 */
export default function StudentCockpitPanel({ cockpit, loading = false }: Props) {
  if (loading) {
    return (
      <section
        aria-labelledby="student-cockpit-title"
        className="bg-[var(--surface-strong)] rounded-2xl shadow-sm border border-[var(--border)] p-4"
      >
        <h2 id="student-cockpit-title" className="font-semibold text-[var(--ink-strong)]">Ringkas murid</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Memuat ringkasan keterlibatan, nilai, dan proyek.</p>
      </section>
    );
  }

  const { engagement, understanding, gradeTrend, projects } = cockpit;
  const chartData = engagement.recentScores.map((point) => ({
    x: point.date,
    y: point.score,
  }));
  const latestGrade = gradeTrend.latest;

  return (
    <section
      aria-labelledby="student-cockpit-title"
      className="bg-[var(--surface-strong)] rounded-2xl shadow-sm border border-[var(--border)] overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
        <h2 id="student-cockpit-title" className="font-semibold text-[var(--ink-strong)]">Ringkas murid</h2>
        <Badge tone={engagement.modelVersion === 2 ? "blue" : "slate"}>
          {engagement.modelVersion === 2 ? "Model baru" : "Model lama"}
        </Badge>
      </div>

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <p className="text-xs text-[var(--ink-muted)]">Keterlibatan terakhir</p>
            <p className="mt-0.5 text-2xl font-bold leading-none text-[var(--ink-strong)]">
              {engagement.lastScore != null ? `${engagement.lastScore}/10` : "—"}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {engagement.lastScoreLabel ?? "Belum ada skor"}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{engagement.denominatorLabel}</p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <p className="text-xs text-[var(--ink-muted)]">Pemahaman terakhir</p>
            <p className="mt-0.5 text-sm font-bold leading-snug text-[var(--ink-strong)]">
              {understanding.latestLabel ?? "Belum ada sesi"}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {understanding.answered} dari {understanding.total} sesi model ini mencatat respons.
            </p>
          </div>
        </div>

        {engagement.recentScores.length >= 2 && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--ink-strong)]">Enam sesi terakhir</p>
              <span className="text-xs text-[var(--ink-muted)]">
                {engagement.recentScores.length} sesi berdata
              </span>
            </div>
            <div className="mt-2">
              <LineChart
                series={[{
                  label: "Skor keterlibatan",
                  data: chartData,
                  areaFill: true,
                  color: "#2563eb",
                }]}
                height={90}
                showAxes
                dateXAxis
                ariaLabel="Garis tren skor keterlibatan enam sesi terakhir"
                formatY={(v) => `${v}`}
                formatTooltip={(v) => `${v}/10`}
              />
            </div>
          </div>
        )}

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--ink-strong)]">Tren nilai</p>
            {gradeTrend.direction && (
              <Badge tone={gradeTrend.direction === "naik" ? "green" : gradeTrend.direction === "turun" ? "red" : "slate"}>
                {DIRECTION_LABEL[gradeTrend.direction]}
              </Badge>
            )}
          </div>
          {latestGrade ? (
            <p className="mt-1 text-sm font-medium text-[var(--ink-strong)] break-words">
              {latestGrade.konteks}: prediksi {latestGrade.predicted || "—"} → akhir {latestGrade.actual || "—"}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[var(--ink-muted)]">Belum ada nilai yang tercatat.</p>
          )}
          <p className="mt-1 text-xs text-[var(--ink-muted)]">{gradeTrend.summary}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[projects.ia, projects.ee].map((project) => (
            <div key={project.code} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">{project.code}</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink-strong)]">
                {project.exists ? `${project.done}/${project.total} milestone` : "Belum ada proyek"}
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{project.label}</p>
            </div>
          ))}
        </div>

        <p className="text-xs font-medium leading-relaxed text-[var(--ink-strong)]">
          {cockpit.decision}
        </p>
      </div>
    </section>
  );
}
