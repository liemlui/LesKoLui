import { test, expect } from "./fixtures";
import { siapkanData, tutupPengganggu } from "./integrityHelpers";

/**
 * Audit 2027-01-02, D-07 + keputusan pemilik (draf & Pengaturan):
 * - bilah Simpan Pengaturan tidak boleh tertutup bottom-nav saat menempel;
 * - perubahan belum disimpan harus memunculkan pilihan Simpan/Buang/Batal
 *   ketika pindah layar lewat nav bawah (navigasi SPA).
 */
test("bilah Simpan terlihat di atas nav dan pindah layar meminta keputusan", async ({ page }) => {
  await siapkanData(page);
  await page.goto("/settings");
  await tutupPengganggu(page);
  await page.getByRole("button", { name: /Profil Tutor/ }).first().click();
  const nama = page.locator("#set-nama-tutor");
  await nama.fill((await nama.inputValue()) + " (uji)");

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.35));
  await page.waitForTimeout(400);
  const hit = await page.evaluate(() => {
    const bar = document.querySelector('[data-bagian="bilah-simpan"]');
    const btn = bar?.querySelector("button");
    if (!bar || !btn) return null;
    const b = btn.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    const nav = document.querySelector("nav");
    return {
      inBar: Boolean(top && bar.contains(top)),
      inNav: Boolean(top && nav && nav.contains(top)),
      tag: top?.tagName ?? null,
    };
  });
  expect(hit, "bilah simpan tidak ditemukan").not.toBeNull();
  expect(hit!.inBar, JSON.stringify(hit)).toBe(true);
  expect(hit!.inNav, JSON.stringify(hit)).toBe(false);

  const navMurid = page.locator("nav").getByRole("link", { name: "Murid" });
  await navMurid.click();
  const dialog = page.getByRole("dialog", { name: "Perubahan belum disimpan" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Batal" }).click();
  await expect(page).toHaveURL(/\/settings$/);

  await navMurid.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Buang perubahan & lanjut" }).click();
  await expect(page).toHaveURL(/\/students$/);
});
