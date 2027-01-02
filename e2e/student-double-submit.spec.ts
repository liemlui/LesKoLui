import { test, expect } from "./fixtures";
import { siapkanData, tutupPengganggu } from "./integrityHelpers";

/**
 * Audit 2027-01-02, E-03/RT-02: form Tambah Murid tidak punya penjaga
 * re-entransi, sehingga dua klik "Simpan" sebelum await selesai membuat dua
 * baris murid. Dua klik dikirim dalam satu task JS seperti dua tap cepat pada
 * perangkat lambat; sebelum perbaikan test ini membaca 2 baris.
 */
async function jumlahMuridBernama(page: import("@playwright/test").Page, nama: string): Promise<number> {
  return page.evaluate((n) => new Promise<number>((resolve) => {
    const req = indexedDB.open("jurnalles");
    req.onerror = () => resolve(-1);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction("students", "readonly");
        const all = tx.objectStore("students").getAll();
        all.onsuccess = () => {
          const rows = (all.result as Array<{ name?: string }>).filter((row) => row.name === n);
          db.close();
          resolve(rows.length);
        };
        all.onerror = () => { db.close(); resolve(-1); };
      } catch {
        db.close();
        resolve(-1);
      }
    };
  }), nama);
}

test("klik ganda Simpan murid baru hanya membuat satu baris", async ({ page }) => {
  await siapkanData(page);
  await page.goto("/students");
  await tutupPengganggu(page);
  await page.getByRole("button", { name: /Tambah Murid/ }).click();
  const nama = "Murid Dobel Uji 2027";
  await page.locator("#name").fill(nama);
  await page.locator("#phone").fill("081234567890");
  const sebelum = await jumlahMuridBernama(page, nama);

  // Dua klik dalam satu task: state `saving` React belum sempat dirender.
  await page.locator('form button[type="submit"]').evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });

  await expect.poll(() => jumlahMuridBernama(page, nama), { timeout: 10_000 }).toBe(sebelum + 1);
  await page.waitForTimeout(800);
  expect(await jumlahMuridBernama(page, nama)).toBe(sebelum + 1);
});
