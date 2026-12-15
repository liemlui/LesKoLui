/**
 * Aksi baris Beranda Uang — helper murni tanpa React/DOM supaya target tiap
 * baris bisa diuji langsung.
 *
 * Baris laporan draf (`tindakan: "finalkan"`) membuka layar Laporan miliknya
 * agar bisa disahkan; baris lain (invoice terbit/lewat/lunas, laporan final,
 * paket) tetap membuka tab Tagihan seperti semula.
 */
import type { BarisTagihan } from "../../lib/financeRows";

export type TabTujuan = "ringkasan" | "tagihan" | "pengeluaran" | "rekap";

export type TujuanBukaBaris =
  | { jenis: "laporan"; reportId: string; url: string }
  | { jenis: "tagihan" };

/** URL layar Laporan untuk satu reportId (di-encode sekali di sini). */
export function urlLaporan(reportId: string): string {
  return `/report?reportId=${encodeURIComponent(reportId)}`;
}

/**
 * Ke mana satu baris membuka. Draf tanpa `reportId` (seharusnya tidak terjadi)
 * jatuh aman ke tab Tagihan supaya klik tidak pernah diam.
 */
export function tujuanBukaBaris(
  baris: Pick<BarisTagihan, "tindakan" | "refs">,
): TujuanBukaBaris {
  if (baris.tindakan === "finalkan" && baris.refs.reportId) {
    const reportId = baris.refs.reportId;
    return { jenis: "laporan", reportId, url: urlLaporan(reportId) };
  }
  return { jenis: "tagihan" };
}

/** Label tombol aksi utama baris — mengikuti `baris.aksi`, bukan keadaan. */
export function labelAksiUtama(baris: Pick<BarisTagihan, "aksi">): string {
  if (baris.aksi.includes("finalkan")) return "Finalkan";
  if (baris.aksi.includes("terbitkan")) return "Terbitkan";
  if (baris.aksi.includes("kirim-wa")) return "Tagih";
  return "Lihat";
}

/** Panggil handler yang tepat untuk satu baris (klik baris maupun tombol aksi). */
export function bukaBaris(
  baris: Pick<BarisTagihan, "tindakan" | "refs">,
  handlers: {
    onBukaSub: (tab: TabTujuan) => void;
    onBukaLaporan: (reportId: string) => void;
  },
): void {
  const tujuan = tujuanBukaBaris(baris);
  if (tujuan.jenis === "laporan") {
    handlers.onBukaLaporan(tujuan.reportId);
    return;
  }
  handlers.onBukaSub("tagihan");
}
