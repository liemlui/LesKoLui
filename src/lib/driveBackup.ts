// Backup ke Google Drive lewat OAuth (scope drive.file — hanya file buatan app).
// Menimpa 1 file tetap (Drive simpan revision history). Butuh env VITE_GOOGLE_CLIENT_ID.
// Google Identity Services (GIS) dimuat on-demand; tak ada dependency npm tambahan.

import { exportBackup, type BackupProgress } from "./backup";
import { getSettings, saveSettings } from "../db/repos";
import type { DriveBackupCheckpoint, Settings } from "../db/types";
import { MAX_DRIVE_CHECKPOINTS, rotateDriveCheckpoints } from "./driveBackupCheckpoints";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const SCOPE = "https://www.googleapis.com/auth/drive.file";
const LEGACY_FILE_NAME = "leskolui-backup.jles";
const CHECKPOINT_PREFIX = "leskolui-backup";

function namaCheckpointDrive(iso: string): string {
  return `${CHECKPOINT_PREFIX}-${iso.replace(/[:.]/g, "-")}.jles`;
}

/** Fitur hanya aktif kalau OAuth Client ID sudah dikonfigurasi. */
export function isDriveConfigured(): boolean {
  return typeof CLIENT_ID === "string" && CLIENT_ID.length > 0;
}

// ── Google Identity Services (GIS) ──────────────────────────────────
type TokenResponse = { access_token?: string; expires_in?: number; error?: string };
interface TokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: TokenResponse) => void;
            error_callback?: (err: { type?: string }) => void;
          }) => TokenClient;
        };
      };
    };
  }
}

let gisPromise: Promise<void> | undefined;
function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { gisPromise = undefined; reject(new Error("Gagal memuat Google Identity Services (cek koneksi).")); };
    document.head.appendChild(s);
  });
  return gisPromise;
}

// Token akses Google (cache di memori, expire ~1 jam). Dipakai relay & GIS.
let cachedToken: { value: string; expiresAt: number } | undefined;

/** Buang cache access-token di memori (mis. saat secret relay diubah/dihapus). */
export function clearDriveTokenCache(): void {
  cachedToken = undefined;
}

/** Ubah error dari Google Identity Services jadi pesan Bahasa Indonesia yang actionable. */
function driveAuthErrorMessage(typeOrError: string | undefined): string {
  if (!typeOrError) return "Gagal mendapat token Google.";
  if (typeOrError === "popup_closed") return "Otorisasi Google dibatalkan.";
  if (typeOrError === "access_denied") return "Akses ke Google Drive tidak digizinkan.";
  if (typeOrError === "origin_mismatch") {
    return "Otorisasi Google gagal (origin_mismatch): origin ini belum didaftarkan di Google Cloud Console → OAuth 2.0 Client IDs → Authorized JavaScript origins. Lihat docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md.";
  }
  if (typeOrError === "invalid_request" || typeOrError === "invalid_client") {
    return `Otorisasi Google gagal (${typeOrError}): VITE_GOOGLE_CLIENT_ID tidak cocok dengan OAuth client di Google Cloud Console. Lihat docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md.`;
  }
  return `Otorisasi Google gagal (${typeOrError}). Error 400 origin_mismatch di popup? Daftarkan origin di Google Cloud Console → Authorized JavaScript origins (lihat docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md).`;
}

// ── Backend token-relay (opsional) ──────────────────────────────────
// Bila dikonfigurasi, app dapat access-token TANPA popup Google (silent),
// memungkinkan backup tanpa tap saat app dibuka & sudah waktunya. Server
// hanya menukar refresh→access; data backup tetap dibuat di perangkat.
const RELAY_SECRET_KEY = "leskolui_relay_secret";

/** True kalau secret relay sudah diisi (di Settings) → mode silent aktif. */
export function isRelayConfigured(): boolean {
  try { return !!localStorage.getItem(RELAY_SECRET_KEY); } catch { return false; }
}

async function getRelayToken(): Promise<string> {
  const secret = (() => { try { return localStorage.getItem(RELAY_SECRET_KEY) || ""; } catch { return ""; } })();
  const res = await fetch(`${location.origin}/api/drive/token`, {
    method: "POST",
    headers: { "x-backup-secret": secret },
    cache: "no-store",
  });
  if (!res.ok) {
    const msg = res.status === 503 ? "Relay backup belum dikonfigurasi di server (env)."
      : res.status === 401 ? "Secret relay salah."
      : res.status === 429 ? "Terlalu banyak percobaan relay. Coba lagi sebentar lagi."
      : `Relay backup gagal (${res.status}).`;
    throw new Error(msg);
  }
  const contentType = res.headers?.get?.("content-type") ?? "";
  if (contentType && !contentType.toLowerCase().includes("json")) {
    throw new Error("Relay backup tidak tersedia di host ini (balasan bukan JSON). Periksa konfigurasi Vercel.");
  }
  let data: { access_token?: string; expires_in?: number };
  try {
    data = (await res.json()) as { access_token?: string; expires_in?: number };
  } catch {
    throw new Error("Balasan relay backup tidak dapat dibaca (bukan JSON). Periksa konfigurasi Vercel.");
  }
  if (!data.access_token) throw new Error("Relay tidak mengembalikan token.");
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

function getToken(forceNew = false): Promise<string> {
  if (!forceNew && cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return Promise.resolve(cachedToken.value);
  }
  if (forceNew) cachedToken = undefined;
  // Mode silent via backend relay (tanpa popup) bila dikonfigurasi.
  if (isRelayConfigured()) return getRelayToken();
  if (!CLIENT_ID) return Promise.reject(new Error("VITE_GOOGLE_CLIENT_ID belum diset."));
  return loadGis().then(
    () =>
      new Promise<string>((resolve, reject) => {
        const client = window.google!.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: (resp) => {
            if (resp.error || !resp.access_token) {
              reject(new Error(driveAuthErrorMessage(resp.error)));
              return;
            }
            cachedToken = { value: resp.access_token, expiresAt: Date.now() + (resp.expires_in ?? 3600) * 1000 };
            resolve(resp.access_token);
          },
          error_callback: (err) => reject(new Error(driveAuthErrorMessage(err?.type))),
        });
        // prompt:'' → konsensus hanya pada akses pertama, lalu silent untuk berikutnya.
        client.requestAccessToken({ prompt: "" });
      }),
  );
}

// ── Drive REST helpers ──────────────────────────────────────────────

/** Ubah status HTTP Drive jadi pesan Bahasa Indonesia yang jelas & actionable. */
function driveErrorMessage(action: string, status: number): string {
  if (status === 401) return `${action} gagal: sesi Google kedaluwarsa. Coba lagi (login ulang bila diminta).`;
  if (status === 403) return `${action} gagal: akses ditolak atau penyimpanan Google Drive penuh.`;
  if (status === 404) return `${action} gagal: file backup tidak ditemukan di Drive.`;
  if (status >= 500) return `${action} gagal: server Google sedang bermasalah. Coba lagi nanti.`;
  return `${action} gagal (kode ${status}).`;
}

/**
 * Fetch Drive dengan auth + retry SEKALI pada 401 (token GIS hanya ~1 jam, bisa
 * basi di tengah pemakaian). Token diambil ulang paksa lalu request diulang.
 */
async function driveFetch(url: string, init: RequestInit): Promise<Response> {
  let token = await getToken();
  let res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    token = await getToken(true); // paksa token baru, lalu ulangi sekali
    res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  }
  return res;
}

type UploadProgress = (fraction: number) => void;

function unggahLewatXhr(
  url: string,
  body: FormData,
  token: string,
  onProgress?: UploadProgress,
): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.max(0, Math.min(1, event.loaded / event.total)));
        }
      };
    }
    xhr.onload = () => resolve({ status: xhr.status, responseText: xhr.responseText });
    xhr.onerror = () => reject(new Error("Koneksi terputus saat mengunggah backup ke Google Drive."));
    xhr.onabort = () => reject(new Error("Unggahan backup ke Google Drive dibatalkan."));
    xhr.send(body);
  });
}

async function unggahMultipart(
  url: string,
  body: FormData,
  onProgress?: UploadProgress,
): Promise<{ status: number; text: string }> {
  if (typeof XMLHttpRequest === "undefined") {
    const res = await driveFetch(url, { method: "POST", body });
    return { status: res.status, text: await res.text() };
  }
  let token = await getToken();
  let res = await unggahLewatXhr(url, body, token, onProgress);
  if (res.status === 401) {
    token = await getToken(true);
    res = await unggahLewatXhr(url, body, token, onProgress);
  }
  return { status: res.status, text: res.responseText };
}

async function createFile(
  blob: Blob,
  fileName = LEGACY_FILE_NAME,
  onProgress?: UploadProgress,
): Promise<string> {
  const metadata = { name: fileName, mimeType: "application/octet-stream" };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("file", blob);
  const { status, text } = await unggahMultipart(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    form,
    onProgress,
  );
  if (status < 200 || status >= 300) throw new Error(driveErrorMessage("Backup ke Drive", status));
  let json: { id?: string };
  try {
    json = JSON.parse(text) as { id?: string };
  } catch {
    throw new Error("Backup ke Drive gagal: balasan Google Drive tidak dapat dibaca.");
  }
  if (!json.id) throw new Error("Backup ke Drive gagal: Google Drive tidak mengembalikan id file.");
  return json.id;
}

async function deleteFile(fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    { method: "DELETE" },
  );
  if (res.status === 404) return; // sudah tidak ada di Drive — anggap bersih
  if (!res.ok) throw new Error(driveErrorMessage("Hapus checkpoint lama", res.status));
}

export interface DriveBackupUploadResult {
  driveBackup: NonNullable<Settings["driveBackup"]>;
  /** Checkpoint yang sudah dihapus file Drive-nya. */
  removed: DriveBackupCheckpoint[];
  /** Checkpoint lama yang gagal dihapus karena gangguan jaringan/Drive. */
  cleanupFailed: DriveBackupCheckpoint[];
}

/**
 * Simpan backup sebagai checkpoint Drive baru, lalu pangkas menjadi maksimal
 * `MAX_DRIVE_CHECKPOINTS` (3) dengan menghapus file tertua. Bila penghapusan
 * file lama gagal, checkpoint lama tetap disimpan di daftar agar dapat dicoba
 * lagi pada backup berikutnya — backup baru tidak dibatalkan karenanya.
 */
export async function uploadBackupCheckpoint(
  blob: Blob,
  existing: Settings["driveBackup"],
  onUploadProgress?: UploadProgress,
): Promise<DriveBackupUploadResult> {
  const backupAt = new Date().toISOString();
  const fileName = namaCheckpointDrive(backupAt);
  const fileId = await createFile(blob, fileName, onUploadProgress);
  const baru: DriveBackupCheckpoint = { fileId, backupAt, fileName, sizeBytes: blob.size };
  const { next, removed } = rotateDriveCheckpoints(existing, baru, MAX_DRIVE_CHECKPOINTS);

  const dihapus: DriveBackupCheckpoint[] = [];
  const gagal: DriveBackupCheckpoint[] = [];
  for (const cp of removed) {
    try {
      await deleteFile(cp.fileId);
      dihapus.push(cp);
    } catch (e) {
      console.warn("Gagal menghapus checkpoint Drive lama:", e);
      gagal.push(cp);
    }
  }
  const checkpoints = [...next, ...gagal].sort((a, b) =>
    b.backupAt.localeCompare(a.backupAt) || b.fileId.localeCompare(a.fileId));
  const terbaru = checkpoints[0];
  return {
    driveBackup: {
      fileId: terbaru.fileId,
      backupAt: terbaru.backupAt,
      checkpoints,
    },
    removed: dihapus,
    cleanupFailed: gagal,
  };
}

/** Cari file backup di Drive berdasar nama (untuk restore di HP baru tanpa fileId lokal). */
export async function findDriveBackup(): Promise<{ id: string; modifiedTime: string } | null> {
  const q = encodeURIComponent(`name contains '${CHECKPOINT_PREFIX}' and trashed=false`);
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc&pageSize=1`,
    { method: "GET" },
  );
  if (!res.ok) throw new Error(driveErrorMessage("Cari file di Drive", res.status));
  const json = (await res.json()) as { files?: { id: string; modifiedTime: string }[] };
  return json.files?.[0] ?? null;
}

/** Unduh isi file backup dari Drive (untuk restore). */
export async function downloadBackupFromDrive(fileId: string): Promise<Blob> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { method: "GET" },
  );
  if (!res.ok) throw new Error(driveErrorMessage("Unduh dari Drive", res.status));
  return res.blob();
}

/**
 * Backup penuh ke Drive: export terenkripsi → upload/overwrite → simpan fileId+waktu.
 * Token diambil lebih dulu agar popup OAuth dekat dengan gesture klik (anti popup-block).
 */
export async function performDriveBackup(
  passphrase: string,
  onProgress?: (progress: BackupProgress) => void,
): Promise<void> {
  await getToken();
  const blob = await exportBackup(passphrase, { onProgress });
  onProgress?.({ stage: "upload", fraction: 0, processedBytes: 0, totalBytes: blob.size });
  const settings = await getSettings();
  const { driveBackup } = await uploadBackupCheckpoint(blob, settings.driveBackup, (fraction) => {
    onProgress?.({
      stage: "upload",
      fraction,
      processedBytes: Math.round(fraction * blob.size),
      totalBytes: blob.size,
    });
  });
  onProgress?.({ stage: "upload", fraction: 1, processedBytes: blob.size, totalBytes: blob.size });
  await saveSettings({ driveBackup, lastBackupAt: driveBackup.backupAt });
}

/** Tes konfigurasi relay: minta token baru lewat relay. Throw kalau gagal. */
export async function testRelay(): Promise<void> {
  if (!isRelayConfigured()) throw new Error("Secret relay belum diisi.");
  await getToken(true);
}

/** Muat GIS lebih awal (mis. saat prompt backup muncul) agar tap-nya responsif. */
export function preloadDrive(): void {
  if (!CLIENT_ID) return;
  void loadGis().catch((e: unknown) => { console.warn("GIS preload failed:", e); });
}
