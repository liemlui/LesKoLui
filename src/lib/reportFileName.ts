/**
 * Nama berkas ekspor laporan — satu sumber, supaya nama yang mengandung garis
 * miring atau titik dua tidak menghasilkan berkas yang aneh atau gagal diunduh.
 *
 * Aturan yang dipertahankan: nama murid tetap ada di nama berkas (keputusan
 * pemilik 4.2). Yang dibersihkan hanya karakter yang tidak sah sebagai nama
 * berkas; teks yang terlihat tutor tidak berubah.
 */
export function namaBerkasLaporan(namaMurid: string, periode: string): string {
  const bersih = (teks: string) =>
    [...teks]
      .filter((ch) => ch.charCodeAt(0) > 31)
      .join("")
      .normalize("NFC")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .trim();
  const nama = bersih(namaMurid) || "Murid";
  const masa = bersih(periode) || "periode";
  return `Laporan-${nama}-${masa}`;
}
