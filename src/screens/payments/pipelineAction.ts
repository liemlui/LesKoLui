/**
 * Pemetaan lokal papan pipeline murid: tahap + aksi per baris.
 *
 * `src/lib/financePipeline.ts` (berkas §3, tidak boleh disentuh) memberi murid
 * paket tanpa laporan final `nextAction: "create-report"` — sama seperti murid
 * bulanan. Murid paket tidak perlu membuat laporan bulanan untuk ditagih; yang
 * mereka perlukan adalah antrean paket di Keuangan. Pemetaan ini hanya berlaku
 * di papan (tidak mengubah lib) dan tidak mengubah aksi murid bulanan/manual.
 */
import { billingPolicyOf } from "../../db/types";
import type { PipelineNextAction, StudentPipelineRow } from "../../lib/financePipeline";

/** Tahap papan. Urutannya adalah urutan pekerjaan, bukan urutan abjad. */
export type TahapPapan =
  | "antrean-paket"
  | "siap-ditagih"
  | "diterbitkan"
  | "belum-lunas"
  | "laporan"
  | "selesai";

export interface AksiPapan {
  label: string;
  href: string;
}

/**
 * Urutan prioritas mode ringkas untuk aksi yang benar-benar dapat dihasilkan
 * `buildStudentPipeline`. "mark-paid" sengaja tidak ada: tipenya masih
 * dipertahankan di `src/lib/financePipeline.ts` (§3) dan pemetaannya di
 * `AKSI`/`tahapPapan`, tetapi pipeline tidak pernah menghasilkannya.
 */
export const URUTAN_PRIORITAS_RINGKAS: readonly PipelineNextAction[] = [
  "send-wa", "create-invoice", "confirm-report", "create-report", "share-report",
];

export function pilihPrioritasRingkas(rows: readonly StudentPipelineRow[]): StudentPipelineRow[] {
  return [...rows]
    .filter((row) => row.nextAction !== null)
    .sort((a, b) => {
      const ia = URUTAN_PRIORITAS_RINGKAS.indexOf(a.nextAction);
      const ib = URUTAN_PRIORITAS_RINGKAS.indexOf(b.nextAction);
      if (ia !== ib) return ia - ib;
      return b.unpaidAmount - a.unpaidAmount;
    })
    .slice(0, 3);
}

export const TAHAP_META: Record<TahapPapan, { label: string; singkat: string }> = {
  "antrean-paket": { label: "Antrean paket", singkat: "Antrean paket" },
  "siap-ditagih": { label: "Siap ditagih", singkat: "Siap ditagih" },
  diterbitkan: { label: "Sudah diterbitkan", singkat: "Diterbitkan" },
  "belum-lunas": { label: "Belum dibayar", singkat: "Belum dibayar" },
  laporan: { label: "Perlu laporan", singkat: "Laporan" },
  selesai: { label: "Sudah selesai", singkat: "Selesai" },
};

/** Urutan tampil jalur: yang paling menuntut tindakan lebih dulu. */
export const URUTAN_TAHAP: TahapPapan[] = [
  "belum-lunas", "siap-ditagih", "antrean-paket", "laporan", "diterbitkan", "selesai",
];

/**
 * Satu tombol utama per baris, dengan kata kerja yang menyebut pekerjaannya.
 * `create-report` dan `confirm-report` tetap ke halaman Laporan karena di sana
 * laporan benar-benar disunting; sisanya ke sub-layar Tagihan.
 */
const AKSI: Record<Exclude<PipelineNextAction, null>, { label: string; route: string }> = {
  "create-report": { label: "Buat laporan", route: "/report?studentId=" },
  "confirm-report": { label: "Periksa & finalkan laporan", route: "/report?studentId=" },
  "create-invoice": { label: "Terbitkan invoice", route: "/payments?tab=tagihan&studentId=" },
  "send-wa": { label: "Kirim pengingat WA", route: "/payments?tab=tagihan&studentId=" },
  "mark-paid": { label: "Tandai lunas", route: "/payments?tab=tagihan&studentId=" },
  "share-report": { label: "Bagikan laporan", route: "/report?studentId=" },
};

/**
 * Murid paket dengan sesi billable tetapi belum ada laporan final diarahkan ke
 * antrean paket, bukan ke layar Laporan untuk membuat laporan bulanan.
 */
export function paketDiAntrean(row: StudentPipelineRow): boolean {
  return row.nextAction === "create-report" && billingPolicyOf(row.student) === "session_count";
}

export function tahapPapan(row: StudentPipelineRow): TahapPapan {
  if (paketDiAntrean(row)) return "antrean-paket";
  switch (row.nextAction) {
    case "create-invoice":
      return "siap-ditagih";
    case "send-wa":
    case "mark-paid":
      return "belum-lunas";
    case "create-report":
    case "confirm-report":
    case "share-report":
      return "laporan";
    default:
      break;
  }
  if (row.unpaidAmount > 0 || row.unpaidCount > 0) return "belum-lunas";
  if (row.draftReportCount > 0) return "laporan";
  if (row.paidAmount > 0 || row.hasConfirmedReport) return "selesai";
  return "diterbitkan";
}

export function aksiPapan(row: StudentPipelineRow): AksiPapan | null {
  if (!row.nextAction) return null;
  if (paketDiAntrean(row)) {
    return {
      label: "Buka antrean paket",
      href: `/payments?tab=tagihan&studentId=${encodeURIComponent(row.student.id)}`,
    };
  }
  const aksi = AKSI[row.nextAction];
  return { label: aksi.label, href: `${aksi.route}${encodeURIComponent(row.student.id)}` };
}
