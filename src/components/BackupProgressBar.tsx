import type { BackupProgress } from "../lib/backup";
import { BACKUP_STEP_LABEL, backupProgressPercent, formatBytes } from "../lib/recoveryPresentation";

/**
 * Bilah kemajuan backup (File/Drive) yang jujur:
 * - persen hanya muncul bila tahapnya terukur;
 * - tahap tanpa ukuran (enkripsi/unggah) ditandai bilah berdenyut tanpa angka palsu;
 * - saat media diproses, byte yang sudah/total ditampilkan supaya tutor tahu kenapa
 *   backup yang berisi banyak foto butuh waktu lebih lama.
 */
export default function BackupProgressBar({
  progress,
  label,
  compact = false,
}: {
  progress: BackupProgress;
  label?: string;
  compact?: boolean;
}) {
  const persen = backupProgressPercent(progress);
  const judul = label ?? BACKUP_STEP_LABEL[progress.stage];
  const detailMedia = progress.stage === "encode-media"
    && progress.totalBytes !== undefined
    && progress.totalBytes > 0
    ? `${formatBytes(progress.processedBytes ?? 0)} dari ${formatBytes(progress.totalBytes)} media`
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-lg bg-[var(--brand-tint-strong)] px-2.5 py-2 text-xs font-medium text-[var(--ink-brand)] ${
        compact ? "space-y-1" : "space-y-1.5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span>{judul}</span>
        {persen !== undefined && <span className="tabular-nums font-semibold">{persen}%</span>}
      </div>
      <div
        role="progressbar"
        aria-label={judul}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={persen}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--brand-tint)]"
      >
        <div
          className={`h-full rounded-full bg-[var(--brand-solid)] ${
            persen === undefined ? "w-full animate-pulse" : "transition-[width] duration-200"
          }`}
          style={persen !== undefined ? { width: `${Math.max(2, persen)}%` } : undefined}
        />
      </div>
      {detailMedia && <p className="text-[11px] font-normal tabular-nums">{detailMedia}</p>}
      {!compact && (
        <p className="text-[11px] font-normal">
          Jangan tutup halaman ini. Backup menyertakan semua foto sesi, jadi waktunya ikut bertambah
          seiring data bertambah.
        </p>
      )}
    </div>
  );
}
