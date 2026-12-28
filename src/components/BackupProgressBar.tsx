import { useEffect, useRef, useState } from "react";
import type { BackupProgress } from "../lib/backup";
import { BACKUP_STEP_LABEL, backupProgressPercent, formatBytes } from "../lib/recoveryPresentation";

/** Rentang persen untuk tahap yang tidak dapat diukur per byte (enkripsi/unggah tanpa XHR). */
const PERKIRAAN: Partial<Record<BackupProgress["stage"], { dari: number; sampai: number }>> = {
  encrypt: { dari: 65, sampai: 84 },
  upload: { dari: 85, sampai: 98 },
};

function formatDurasi(ms: number): string {
  const totalDetik = Math.max(0, Math.floor(ms / 1000));
  if (totalDetik < 60) return `${totalDetik} dtk`;
  const menit = Math.floor(totalDetik / 60);
  const detik = totalDetik % 60;
  return `${menit} mnt ${detik} dtk`;
}

/**
 * Bilah kemajuan backup (File/Drive):
 * - selalu menampilkan persentase keseluruhan;
 * - tahap terukur (baca, siapkan media, unggah XHR) memakai angka nyata;
 * - tahap tak terukur (enkripsi WebCrypto) memakai perkiraan berbasis waktu yang
 *   diberi tanda "perkiraan" — bukan angka palsu yang mengaku selesai;
 * - menampilkan waktu berjalan + perkiraan sisa supaya tutor tahu berapa lama
 *   harus menunggu.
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
  const [sekarang, setSekarang] = useState(() => Date.now());
  const mulaiRef = useRef(Date.now());
  const tahapRef = useRef<{ stage: BackupProgress["stage"]; at: number }>({
    stage: progress.stage,
    at: Date.now(),
  });

  useEffect(() => {
    const id = setInterval(() => setSekarang(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (tahapRef.current.stage !== progress.stage) {
      tahapRef.current = { stage: progress.stage, at: Date.now() };
    }
  }, [progress.stage]);

  const persenTerukur = backupProgressPercent(progress);
  const perkiraan = PERKIRAAN[progress.stage];
  const perluPerkiraan = persenTerukur === undefined && perkiraan !== undefined;
  const lamaTahap = Math.max(0, sekarang - tahapRef.current.at);
  // Kurva asimtotis: bergerak cepat di awal lalu melambat mendekati batas atas
  // sampai WebCrypto benar-benar selesai.
  const porsiPerkiraan = Math.min(0.92, 1 - Math.exp(-lamaTahap / 6000));
  const persen = persenTerukur ?? (perkiraan
    ? Math.round(perkiraan.dari + (perkiraan.sampai - perkiraan.dari) * porsiPerkiraan)
    : 0);
  const elapsedMs = Math.max(0, sekarang - mulaiRef.current);
  const sisaMs = persen > 0 && persen < 100
    ? Math.max(0, Math.round(elapsedMs * (100 - persen) / persen))
    : 0;

  const judul = label ?? BACKUP_STEP_LABEL[progress.stage];
  const detailMedia = (progress.stage === "encode-media" || progress.stage === "upload")
    && progress.totalBytes !== undefined
    && progress.totalBytes > 0
    ? progress.stage === "upload"
      ? `${formatBytes(progress.processedBytes ?? 0)} dari ${formatBytes(progress.totalBytes)} terunggah`
      : `${formatBytes(progress.processedBytes ?? 0)} dari ${formatBytes(progress.totalBytes)} media`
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
        <span className="tabular-nums font-semibold">
          {perluPerkiraan ? "±" : ""}{persen}%
        </span>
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
          className="h-full rounded-full bg-[var(--brand-solid)] transition-[width] duration-200"
          style={{ width: `${Math.max(2, Math.min(100, persen))}%` }}
        />
      </div>
      {detailMedia && <p className="text-[11px] font-normal tabular-nums">{detailMedia}</p>}
      <p className="text-[11px] font-normal tabular-nums">
        Sudah berjalan {formatDurasi(elapsedMs)}
        {persen > 0 && persen < 100 ? ` · perkiraan sisa ± ${formatDurasi(sisaMs)}` : ""}
      </p>
      {perluPerkiraan && (
        <p className="text-[11px] font-normal">
          Perkiraan — tahap {progress.stage === "encrypt" ? "enkripsi" : "unggah"} tidak dapat diukur per byte.
        </p>
      )}
      {!compact && (
        <p className="text-[11px] font-normal">
          Jangan tutup halaman ini. Backup menyertakan semua foto sesi, jadi waktunya ikut bertambah
          seiring data bertambah.
        </p>
      )}
    </div>
  );
}
