/**
 * Nama berkas ekspor laporan — satu sumber, supaya nama yang mengandung garis
 * miring atau titik dua tidak menghasilkan berkas yang aneh atau gagal diunduh.
 *
 * Aturan yang dipertahankan: nama murid tetap ada di nama berkas (keputusan
 * pemilik 4.2). Yang dibersihkan hanya karakter yang tidak sah sebagai nama
 * berkas; teks yang terlihat tutor tidak berubah.
 */
/** Satu segmen nama berkas yang aman untuk semua sistem berkas; fallback bila kosong. */
export function segmenNamaBerkas(teks: string, fallback: string): string {
  const bersih = [...teks]
    .filter((ch) => ch.charCodeAt(0) > 31)
    .join("")
    .normalize("NFC")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .trim();
  return bersih || fallback;
}

export function namaBerkasLaporan(namaMurid: string, periode: string): string {
  return `Laporan-${segmenNamaBerkas(namaMurid, "Murid")}-${segmenNamaBerkas(periode, "periode")}`;
}
