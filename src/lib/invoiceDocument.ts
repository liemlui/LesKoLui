/**
 * Identitas dokumen invoice untuk orang tua — nomor invoice, tanggal terbit,
 * dan nama berkas "Rincian Les".
 *
 * Nomor diturunkan deterministik dari data yang sudah tersimpan (bulan + id
 * invoice), jadi tidak perlu kolom/tabel baru, stabil untuk data lama, dan
 * tidak berubah saat invoice dipulihkan (ID ikut dipulihkan). Jatuh tempo
 * sengaja tidak dicetak di dokumen orang tua (keputusan pemilik 2026-12-30).
 */
import type { Payment } from "../db/types";
import { dateInWIB } from "./format";
import { segmenNamaBerkas } from "./reportFileName";

/** Nomor invoice yang terbaca manusia, mis. `INV-202606-3FA9C1`. */
export function nomorInvoice(payment: Pick<Payment, "id" | "month">): string {
  const bulan = payment.month.replace(/[^0-9]/g, "").slice(0, 6).padEnd(6, "0");
  const kode = payment.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase().padStart(6, "0");
  return `INV-${bulan}-${kode}`;
}

/**
 * Tanggal terbit invoice (YYYY-MM-DD, WIB) dari `createdAt`.
 * `undefined` untuk data lama yang belum punya `createdAt` — jangan dikira-kira.
 */
export function tanggalTerbitInvoice(payment: Pick<Payment, "createdAt">): string | undefined {
  if (!payment.createdAt) return undefined;
  return dateInWIB(payment.createdAt) ?? payment.createdAt.slice(0, 10);
}

/** Nama berkas "Rincian Les" (D19) dengan pembersih karakter yang sama dengan laporan. */
export function namaBerkasRincianLes(studentName: string, month: string, ext: string): string {
  return `rincian-les-${segmenNamaBerkas(studentName, "Murid")}-${segmenNamaBerkas(month, "periode")}.${ext}`;
}
