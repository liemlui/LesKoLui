import { describe, expect, it } from "vitest";
import manualFormSrc from "../screens/payments/ManualInvoiceForm.tsx?raw";
import guideSrc from "../../docs/01-PANDUAN-TAGIHAN.md?raw";

/**
 * K9 (keputusan pemilik 2026-12-15): rujukan "Tutup Bulan"/"Tutup Buku" dan
 * janji "laporan susulan" yang tidak punya produsen harus hilang dari UI dan
 * panduan aktif. Audit 2027-01-02 menemukan label "+ Tagihan Manual (di luar
 * tutup bulan)" dan panduan yang masih mengajarkan alur itu.
 */
describe("teks mati tagihan (K9)", () => {
  it("tombol Tagihan Manual tidak menyebut tutup bulan", () => {
    expect(manualFormSrc).not.toMatch(/tutup bulan/i);
    expect(manualFormSrc).toContain("Tagihan Manual (tanpa laporan)");
  });

  it("panduan tagihan aktif tidak mengajarkan Tutup Bulan/Tutup Buku", () => {
    expect(guideSrc).not.toMatch(/tutup bulan|tutup buku/i);
    expect(guideSrc).not.toMatch(/terbitkan\s+\*\*laporan susulan\*\*/i);
  });
});
