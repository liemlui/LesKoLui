import { describe, expect, it } from "vitest";
import invoiceModalSrc from "../screens/payments/InvoiceModal.tsx?raw";
import changelogSrc from "../components/ChangelogModal.tsx?raw";
import barChartSrc from "../components/charts/BarChart.tsx?raw";
import lineChartSrc from "../components/charts/LineChart.tsx?raw";

/**
 * Penjaga sumber untuk perbaikan kontras audit 2027-01-02 (disetujui pemilik).
 * Perilaku runtime-nya diukur e2e/a11y-audit-2027.spec.ts; berkas ini menjaga
 * agar nilai yang sudah dinyatakan gagal WCAG tidak kembali lewat suntingan.
 */
describe("kontras teks — nilai terlarang", () => {
  it("label dokumen Rincian Les tidak memakai #9ca3af (2,54:1)", () => {
    expect(invoiceModalSrc).not.toMatch(/#9ca3af/i);
  });

  it("header Catatan perubahan tidak menurunkan teks putih dengan opacity-80", () => {
    expect(changelogSrc).not.toMatch(/opacity-80/);
  });

  it("teks sumbu grafik tidak memakai --border-strong (2,49–2,60:1)", () => {
    expect(barChartSrc).not.toContain('fill="var(--border-strong)"');
    expect(lineChartSrc).not.toContain('fill="var(--border-strong)"');
  });
});
