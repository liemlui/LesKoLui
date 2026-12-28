import { db } from "../../db/db";
import { logAudit } from "../../db/repos";
import { RESET_TABLES } from "./dangerZoneRows";
import { PIN_RESET_PENDING_KEY, tandaiPinBelumDibuat } from "../../lib/pinReset";
import { removeLocalItem } from "../../lib/safeStorage";

/**
 * Kunci `localStorage` yang ikut dibersihkan "Hapus Semua Data" (keputusan pemilik
 * 2026-12-28, F12-A). Dua kunci SENGAJA tidak ada di sini:
 * - `leskolui_drive_pass` — kata sandi enkripsi backup tetap disimpan sesuai
 *   pilihan pemilik (teks di `DangerZoneSection.tsx` menyebutnya);
 * - `PIN_RESET_PENDING_KEY` — penanda ajakan memasang PIN baru (G3-10 butir 3)
 *   justru harus bertahan dan ditulis ulang sesudah reset.
 *
 * `leskolui_update_dismissed_until` ikut dibersihkan karena sekelas snooze/cache
 * aplikasi, supaya teks "yang tetap ada" di layar tidak menyisakan kunci lain.
 */
export const RESET_LOCAL_STORAGE_KEYS: readonly string[] = [
  "leskolui_last_auto_backup_prompt",
  "leskolui_relay_secret",
  "leskolui_drive_auto",
  "leskolui:ai-pricing:v1",
  "leskolui:ai-kurs:v1",
  "leskolui-last-seen-version",
  "leskolui_nag_snooze_until",
  "leskolui_install_snooze_until",
  "leskolui_update_dismissed_until",
  "attention_inbox_collapsed",
  "pin_lockout",
];

/**
 * Hapus kunci-kunci reset dari `localStorage` dengan jalur aman. Storage yang
 * diblokir (mode privat / cookie ditolak) tidak boleh menggagalkan reset, jadi
 * setiap penghapusan memakai helper aman yang menelan galat.
 */
export function bersihkanLocalStorageReset(hapus: (key: string) => void = removeLocalItem): void {
  for (const key of RESET_LOCAL_STORAGE_KEYS) {
    if (key === PIN_RESET_PENDING_KEY) continue;
    try { hapus(key); } catch { /* penyimpanan tidak tersedia */ }
  }
}

/**
 * Jalankan "Hapus Semua Data".
 *
 * Dipisah dari komponennya karena dua sebab:
 * 1. **`react-refresh/only-export-components`** — berkas komponen tidak boleh
 *    mengekspor fungsi biasa, kalau tidak HMR-nya mati.
 * 2. Urutannya perlu bisa dibaca dan dites sendiri. Urutan yang **mengikat**:
 *    bersihkan tabel dulu → tulis SATU catatan audit → pemanggil memuat ulang.
 *    `logAudit` menulis ke `db.auditLog` yang ikut dibersihkan, jadi urutan
 *    sebaliknya akan menghapus jejaknya sendiri dan tidak ada bukti bahwa reset
 *    pernah terjadi.
 *
 * G3-10 butir 4 meminta jejak audit itu tetap ada — itulah alasan urutan ini
 * ditulis di sini, bukan diserahkan pada urutan pemanggilan di komponen.
 */
export async function jalankanResetSemuaData(): Promise<void> {
  const tabel = RESET_TABLES.map((t) => t.ambil());
  await db.transaction("rw", tabel, async () => {
    for (const t of tabel) await t.clear();
  });
  await logAudit("data.reset", "data");
  // Pembersihan kunci localStorage mengikuti keputusan F12-A: cache/rahasia
  // aplikasi dibuang (termasuk pengingat backup terakhir supaya pengingat muncul
  // lagi), sedangkan `leskolui_drive_pass` dan penanda PIN di bawah dipertahankan.
  bersihkanLocalStorageReset();
  // G3-10 butir 3. Penanda ini justru HARUS bertahan melewati pembersihan tabel,
  // karena tabel `settings` (tempat PIN Keuangan) ikut terhapus: tanpa penanda di
  // luar basis data, halaman sesudah muat ulang tidak punya cara tahu bahwa yang
  // hilang termasuk PIN, dan tutor hanya melihat Beranda kosong tanpa penjelasan.
  // Urutannya mengikat: ditulis SESUDAH pembersihan, sebab `localStorage` tidak
  // ikut dibersihkan `db.transaction` di atas.
  tandaiPinBelumDibuat();
}
