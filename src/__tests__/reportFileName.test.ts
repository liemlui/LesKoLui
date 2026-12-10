import { describe, expect, it } from "vitest";
import { namaBerkasLaporan } from "../lib/reportFileName";

/**
 * Nama berkas ekspor laporan (temuan audit 2026-12-10 S8).
 * Aturan pemilik: nama murid dipertahankan di nama berkas. Yang dibersihkan
 * hanya karakter yang tidak sah — dulu hanya spasi yang diganti.
 */
describe("namaBerkasLaporan", () => {
  it("mempertahankan nama murid dan periode", () => {
    expect(namaBerkasLaporan("Andi Pratama", "Juni 2026")).toBe("Laporan-Andi-Pratama-Juni-2026");
  });

  it("mengganti karakter yang tidak sah sebagai nama berkas", () => {
    expect(namaBerkasLaporan('A/B:C*D?E"F<G>H|I', "Juli/Agu")).toBe("Laporan-A-B-C-D-E-F-G-H-I-Juli-Agu");
  });

  it("tidak meninggalkan tanda hubung ganda atau di ujung", () => {
    expect(namaBerkasLaporan("  Ani  ", " 2026 ")).toBe("Laporan-Ani-2026");
  });

  it("tetap menghasilkan nama yang bisa dipakai bila nama murid kosong", () => {
    expect(namaBerkasLaporan("", "")).toBe("Laporan-Murid-periode");
  });
});
