/**
 * Dua penjaga tampilan yang menyentuh uang/data (keputusan pemilik K4 · K5).
 *
 * 1. **Riwayat Aktivitas** — saat uang terkunci, nominal di teks audit tidak
 *    boleh ada di body, `aria-label`, maupun `title`; sesudah PIN dibuka,
 *    nominal tampil apa adanya. Data audit sendiri tidak berubah.
 * 2. **Foto laporan final** — sesi lama yang dirujuk laporan final tidak
 *    diperkecil/dihapus; sesi non-final tetap diproses; jumlah yang dilewati
 *    terlihat di pesan.
 */
import { expect, test } from "./fixtures";
import {
  bukaHalaman, siapkanData, tidakAdaNominalMentah,
} from "./integrityHelpers";

test.use({
  launchOptions: process.env.SYSTEM_CHROME_PATH
    ? { executablePath: process.env.SYSTEM_CHROME_PATH }
    : undefined,
});

test("nominal Riwayat Aktivitas tersamar saat uang terkunci dan tampil setelah PIN", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  await bukaHalaman(page, "/settings");

  const bagian = page.locator('[data-bagian="riwayat"]');
  await bagian.getByRole("button").first().click();
  await expect(bagian.getByText("Nominal di riwayat disamarkan.", { exact: false }))
    .toBeVisible({ timeout: 20_000 });
  await expect(bagian.getByText("Rp ••••••").first()).toBeVisible();

  // 140000 = pengeluaran seed 2026-03-10; teks auditnya tersimpan mentah,
  // tetapi tidak boleh terbaca selama uang terkunci.
  await tidakAdaNominalMentah(page, 140_000);

  await bagian.getByRole("button", { name: "Buka angka uang" }).click();
  const sheet = page.getByRole("dialog", { name: "Buka angka uang" });
  await expect(sheet).toBeVisible();
  await sheet.getByPlaceholder("6 digit").fill("123456");
  await sheet.getByRole("button", { name: "Buka", exact: true }).click();
  await expect(sheet).toBeHidden({ timeout: 20_000 });

  await expect(bagian.getByText(/140000/).first()).toBeVisible({ timeout: 20_000 });
  await expect(bagian.getByText("Nominal di riwayat disamarkan.", { exact: false }))
    .toBeHidden();

  // Data audit tidak diubah oleh gerbang tampilan.
  const mentah = await page.evaluate(async () => {
    const { db } = await import("/src/db/db.ts");
    const entries = await db.auditLog.toArray();
    return entries.some((e: { details?: string }) => (e.details ?? "").includes("140000"));
  });
  expect(mentah).toBe(true);
});

test("foto sesi di laporan final dilewati; foto sesi non-final tetap diproses", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  await bukaHalaman(page, "/settings");

  const backup = page.locator('[data-bagian="backup"]');
  await backup.getByRole("button").first().click();

  const hapus = page.getByRole("button", { name: /Hapus \d+ foto lama/ });
  await expect(hapus).toBeVisible({ timeout: 30_000 });
  // Seed: 3 foto 2025 (tidak dirujuk laporan) + 4 foto Juni 2026 di laporan
  // final Andi. Sejak 2026-12-28 keempat foto Juni itu juga > 6 bulan (cutoff
  // bergeser mengikuti tanggal hari ini), jadi totalnya 7.
  await expect(hapus).toHaveText("Hapus 7 foto lama");
  await hapus.click();

  const konfirmasi = page.getByRole("dialog", { name: /Hapus \d+ foto lama\?/ });
  await expect(konfirmasi).toBeVisible();
  await expect(konfirmasi).toContainText("dilewati");
  await konfirmasi.getByRole("button", { name: "Hapus permanen" }).click();

  await expect(page.getByText(/3 foto lama dihapus · 4 dilewati karena laporan final/))
    .toBeVisible({ timeout: 30_000 });

  const foto = await page.evaluate(async () => {
    const { db } = await import("/src/db/db.ts");
    const rows = await db.sessions.toArray();
    return rows
      .filter((s: { photo?: Blob }) => Boolean(s.photo))
      .map((s: { date: string }) => s.date);
  });
  // Foto di laporan final (statusless dibaca final) tetap ada.
  expect(foto).toContain("2026-06-02");
  expect(foto).toContain("2026-06-06");
  // Foto lama yang tidak dirujuk laporan sudah dihapus.
  expect(foto).not.toContain("2025-10-14");
  expect(foto).not.toContain("2025-11-25");
  expect(foto).not.toContain("2025-10-20");

  // Perkecil manual juga melewati sesi laporan final dan menyebut jumlahnya.
  await page.getByRole("button", { name: "Perkecil foto (tanpa menghapus)" }).click();
  await expect(page.getByText(/Tidak ada foto yang bisa diperkecil lagi · 4 dilewati karena laporan final/))
    .toBeVisible({ timeout: 30_000 });
});
