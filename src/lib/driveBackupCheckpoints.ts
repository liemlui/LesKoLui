import type { DriveBackupCheckpoint, Settings } from "../db/types";

/** Jumlah checkpoint Drive yang disimpan bergilir. */
export const MAX_DRIVE_CHECKPOINTS = 3;

type DriveBackupInfo = NonNullable<Settings["driveBackup"]>;

function checkpointSah(value: unknown): value is DriveBackupCheckpoint {
  if (!value || typeof value !== "object") return false;
  const cp = value as Partial<DriveBackupCheckpoint>;
  return typeof cp.fileId === "string"
    && cp.fileId.length > 0
    && typeof cp.backupAt === "string"
    && !Number.isNaN(Date.parse(cp.backupAt));
}

/**
 * Semua checkpoint yang dikenal, terbaru lebih dulu dan tanpa duplikat `fileId`.
 * Data lama hanya punya `{ fileId, backupAt }` di level atas — itu tetap dibaca
 * sebagai satu checkpoint supaya backup sebelum fitur ini tidak hilang.
 */
export function normalizeDriveCheckpoints(
  driveBackup?: Partial<DriveBackupInfo> | null,
): DriveBackupCheckpoint[] {
  const map = new Map<string, DriveBackupCheckpoint>();
  if (Array.isArray(driveBackup?.checkpoints)) {
    for (const raw of driveBackup.checkpoints) {
      if (checkpointSah(raw)) map.set(raw.fileId, raw);
    }
  }
  if (
    typeof driveBackup?.fileId === "string"
    && driveBackup.fileId.length > 0
    && typeof driveBackup.backupAt === "string"
    && !Number.isNaN(Date.parse(driveBackup.backupAt))
    && !map.has(driveBackup.fileId)
  ) {
    map.set(driveBackup.fileId, {
      fileId: driveBackup.fileId,
      backupAt: driveBackup.backupAt,
    });
  }
  return [...map.values()].sort((a, b) =>
    b.backupAt.localeCompare(a.backupAt) || b.fileId.localeCompare(a.fileId));
}

/** Daftar untuk ditampilkan ke tutor (maksimal `max`, terbaru lebih dulu). */
export function listDriveCheckpoints(
  driveBackup?: Partial<DriveBackupInfo> | null,
  max = MAX_DRIVE_CHECKPOINTS,
): DriveBackupCheckpoint[] {
  return normalizeDriveCheckpoints(driveBackup).slice(0, max);
}

/**
 * Masukkan checkpoint baru lalu pangkas ke `max` terbaru.
 * `removed` adalah checkpoint yang keluar dari daftar dan file Drive-nya perlu
 * dihapus pemanggil.
 */
export function rotateDriveCheckpoints(
  existing: Partial<DriveBackupInfo> | null | undefined,
  checkpoint: DriveBackupCheckpoint,
  max = MAX_DRIVE_CHECKPOINTS,
): { next: DriveBackupCheckpoint[]; removed: DriveBackupCheckpoint[] } {
  const all = normalizeDriveCheckpoints(existing)
    .filter((cp) => cp.fileId !== checkpoint.fileId);
  const next = [checkpoint, ...all]
    .sort((a, b) => b.backupAt.localeCompare(a.backupAt) || b.fileId.localeCompare(a.fileId))
    .slice(0, max);
  const removed = all.filter((cp) => !next.some((n) => n.fileId === cp.fileId));
  return { next, removed };
}

/** Bentuk `Settings.driveBackup` dari daftar checkpoint (terbaru jadi level atas). */
export function driveBackupInfoFromCheckpoints(
  checkpoints: DriveBackupCheckpoint[],
): DriveBackupInfo | undefined {
  const urut = [...checkpoints].sort((a, b) =>
    b.backupAt.localeCompare(a.backupAt) || b.fileId.localeCompare(a.fileId));
  if (urut.length === 0) return undefined;
  return {
    fileId: urut[0].fileId,
    backupAt: urut[0].backupAt,
    checkpoints: urut,
  };
}
