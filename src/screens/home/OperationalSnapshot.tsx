import MetricCard from "../../components/dashboard/MetricCard";
import { UsersIcon } from "../../components/icons";

interface Props {
  activeStudents: number;
  onActiveStudentsClick?: () => void;
}

/**
 * Ringkasan operasional Beranda.
 *
 * Sejak RENCANA-COCKPIT item D, ringkasan minggu pindah ke `WeekCockpitCard`
 * supaya ada satu sumber angka minggu ini. Komponen ini tinggal menjaga
 * pintasan murid aktif di dalam blok "Hari Ini".
 */
export default function OperationalSnapshot({ activeStudents, onActiveStudentsClick }: Props) {
  return (
    <section
      className="mt-3 border-t border-[var(--border)] pt-3"
      aria-label="Ringkasan operasional"
    >
      <MetricCard
        label="Murid aktif"
        value={activeStudents}
        description="Kelola jadwal & follow-up."
        icon={<UsersIcon size={14} />}
        tone="blue"
        action="Lihat murid"
        onClick={onActiveStudentsClick}
      />
    </section>
  );
}
