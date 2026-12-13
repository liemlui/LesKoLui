/**
 * Helper bersama untuk spec integritas tagihan/data (Gelombang 3).
 *
 * Semua helper di sini hanya menyiapkan keadaan yang **sama seperti pemakaian
 * nyata**: seed DEV, tutup pengganggu, dan buka gerbang PIN Keuangan. Tidak ada
 * data asli yang disentuh — fixture memakai dataset sintetis di peramban.
 */
import { expect, rekamKonsol, tungguSeedSelesai } from "./fixtures";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const PIN_KEUANGAN = "123456";

/** Versi aplikasi dari `package.json` — dipakai menandai Catatan perubahan sudah dilihat. */
const VERSI_APLIKASI = `v${(JSON.parse(
  readFileSync(join(process.cwd(), "package.json"), "utf8"),
) as { version: string }).version}`;

/**
 * Tutup modal/banner yang muncul sendiri: Catatan perubahan, peringatan backup,
 * dan ajakan backup mingguan. Klik lewat DOM karena tombol di sheet panjang bisa
 * berada di luar viewport (jebakan `ATURAN-AI.md` §7).
 */
export async function tutupPengganggu(page: Page): Promise<void> {
  /**
   * Tandai Catatan perubahan sudah dilihat **sesuai versi aplikasi sekarang**.
   * Nilai lama `v1.41.0` justru membuat modal itu muncul di setiap navigasi
   * (komponennya membandingkan ketidaksamaan versi), dan modal itulah yang
   * menutupi tombol pada percobaan pertama penulisan spec ini.
   */
  await page
    .evaluate(async () => {
      try {
        const { APP_VERSION } = await import("/src/lib/version.ts");
        localStorage.setItem("leskolui-last-seen-version", APP_VERSION);
      } catch {
        // Modul belum siap: modal ditutup lewat tombol di bawah.
      }
    })
    .catch(() => { /* halaman belum siap; tombol tetap dicoba */ });

  const mengerti = page.getByRole("button", { name: /Mengerti/ });
  await expect(mengerti).toBeVisible({ timeout: 8000 }).catch(() => { /* tidak ada modal */ });
  if (await mengerti.isVisible().catch(() => false)) {
    await mengerti.evaluate((el: HTMLElement) => el.click());
    await expect(page.getByRole("dialog", { name: "Catatan perubahan" }))
      .toBeHidden({ timeout: 10_000 })
      .catch(() => { /* modal sudah tertutup */ });
  }

  // Banner peringatan/backup yang menutupi header dan tombol.
  for (const nama of [
    "Tutup pengingat backup",
    "Tutup peringatan",
    "Besok",
    "Nanti",
  ]) {
    for (let i = 0; i < 2; i += 1) {
      const tombol = page.getByRole("button", { name: nama, exact: true }).first();
      await expect(tombol).toBeVisible({ timeout: 2000 }).catch(() => { /* tidak muncul */ });
      if (!(await tombol.isVisible().catch(() => false))) break;
      await tombol.evaluate((el: HTMLElement) => el.click());
      await page.waitForTimeout(150);
    }
  }
}

/**
 * Muat aplikasi dengan data seed yang bersih, lalu tunggu seeder selesai.
 *
 * Sinyalnya pesan konsol seeder, bukan "murid sudah kelihatan": seeder menulis
 * bertahap dan sesi baru lengkap beberapa detik setelah murid pertama muncul.
 */
export async function siapkanData(page: Page): Promise<void> {
  /**
   * Didaftarkan sesudah init script fixture, jadi **jalan belakangan** di setiap
   * navigasi. Fixture menulis `v1.41.0`; nilai itu justru memunculkan Catatan
   * perubahan (komponennya membandingkan ketidaksamaan versi, bukan urutan).
   * Menulis versi aplikasi sekarang berarti modal itu tidak pernah menutupi
   * tombol pada navigasi berikutnya.
   */
  await page.addInitScript((versi: string) => {
    localStorage.setItem("leskolui-last-seen-version", versi);
  }, VERSI_APLIKASI);
  const pesan = rekamKonsol(page);
  await page.goto("/");
  const selesai = await tungguSeedSelesai(page, pesan);
  if (!selesai) {
    throw new Error(`Seed DEV tidak selesai. Jejak konsol: ${pesan.slice(-8).join(" | ")}`);
  }
  await tutupPengganggu(page);
}

/** Navigasi ke URL lain, lalu tutup banner yang muncul ulang sesudah muat. */
export async function bukaHalaman(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await tutupPengganggu(page);
}

/** Isi PIN di gerbang layar Uang (placeholder "PIN (6 digit)"). */
export async function bukaGerbangPin(page: Page): Promise<void> {
  const pin = page.getByPlaceholder("PIN (6 digit)");
  await expect(pin).toBeVisible({ timeout: 30_000 });
  await pin.fill(PIN_KEUANGAN);
  await expect(pin).toHaveValue(PIN_KEUANGAN);
  await page.getByRole("button", { name: "Buka", exact: true }).click();
  await expect(pin).toBeHidden({ timeout: 30_000 });
  await expect(page.getByText("PIN salah.", { exact: true })).toBeHidden();
}

/** Buka tab Penagihan (gerbang PIN) dan tunggu daftar tagihan benar-benar siap. */
export async function masukTagihan(page: Page): Promise<void> {
  await bukaHalaman(page, "/payments?tab=tagihan");
  await bukaGerbangPin(page);
  await tutupPengganggu(page);
  await expect(page.getByText("Daftar tagihan", { exact: true })).toBeVisible({ timeout: 30_000 });
}

/**
 * Isi PIN pada `PinConfirmModal` yang muncul sesudah sheet konfirmasi ditutup.
 * Sheet konfirmasi sudah tidak ada di DOM saat ini, jadi dialog berjudul sama
 * hanya satu — jumlah yang sama itu yang dulu membuat spec rapuh.
 */
export async function konfirmasiPin(
  page: Page,
  judul: string,
  labelTombol: string,
): Promise<void> {
  const pin = page.getByPlaceholder("PIN", { exact: true });
  await expect(pin).toBeVisible({ timeout: 15_000 });
  await pin.fill(PIN_KEUANGAN);
  const dialog = page.getByRole("dialog", { name: judul });
  await dialog.getByRole("button", { name: labelTombol, exact: true }).click();
  await expect(pin).toBeHidden({ timeout: 20_000 });
}

/**
 * Nominal uang yang disamarkan aplikasi. Dipakai untuk membuktikan tidak ada
 * angka mentah yang lolos lewat teks, `aria-label`, maupun `title`.
 */
export async function tidakAdaNominalMentah(page: Page, nominal: number): Promise<void> {
  const teks = nominal.toString();
  const berpemisah = teks.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = await page.locator("body").innerText();
  expect(body).not.toContain(teks);
  expect(body).not.toContain(berpemisah);
  await expect(page.locator(`[aria-label*="${teks}"], [title*="${teks}"]`)).toHaveCount(0);
  await expect(page.locator(`[aria-label*="${berpemisah}"], [title*="${berpemisah}"]`))
    .toHaveCount(0);
}
