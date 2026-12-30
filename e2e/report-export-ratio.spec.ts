/**
 * D-2 (docs/UI-UX-ANALYSIS.md): export laporan per rasio untuk layout
 * representatif — 3 layout (Cards=classic, Infografis Expert=modern,
 * Analitik=analytic) × 3 format:
 *   - JPG  → rasio 3:4 (state default, ramah WhatsApp)
 *   - PNG  → rasio 3:4
 *   - PDF  → otomatis memaksa rasio "auto" lalu restore (useReportExport)
 * Verifikasi per skenario: event download terhasil dengan ekstensi benar,
 * tombol kembali enabled (export selesai), tanpa pesan "Gagal ekspor", dan
 * tanpa pageerror (font-embed timeout / overflow detection tidak boleh crash).
 */
import {
  test, expect, pilihMuridDanTungguSiap, bukaDenganDataBersih, ringkasKonsol,
} from "./fixtures";
import { type Page } from "@playwright/test";

async function closeChangelog(page: Page) {
  try {
    const btn = page.getByText(/Mengerti|Terima Kasih/);
    if (await btn.isVisible({ timeout: 1500 })) {
      await btn.click();
      await page.waitForTimeout(300);
    }
  } catch { /* tidak ada modal */ }
}

const REPRESENTATIVE_LAYOUTS = ["Cards", "Infografis Expert", "Analitik"];

/**
 * Buka panel tampilan laporan, tampilkan daftar chip susunan, lalu klik chip yang
 * diminta.
 *
 * Panel `<details>` ini dikontrol state React (`open={designOpen}`), jadi klik
 * pada summary bisa kalah balapan dengan render ulang — dan daftar chip-nya
 * sendiri tersembunyi di balik chip "Susunan" (`showLayoutList`). Sejak G3-08
 * chip itu bernama "Susunan", bukan lagi "Layout". Karena itu pemilihan diulang
 * sambil **memeriksa keadaan sebenarnya** (atribut `open` dan visibilitas tombol),
 * bukan menebak jumlah klik. Versi yang menebak 4 klik membuat spec ini merah
 * acak — layout yang gagal berubah tiap run.
 */
async function pickLayout(page: Page, layoutName: string) {
  const details = page.locator("details").filter({ hasText: "Tema:" });
  const summary = details.locator("summary").first();
  const toggle = page.getByRole("button", { name: "Susunan", exact: true });
  // G3-08 mengubah chip susunan menjadi `role="radio"` di dalam `radiogroup`
  // (sebelumnya tombol biasa). Pencarian karena itu memakai peran radio —
  // `getByRole("button", ...)` tidak akan pernah menemukannya lagi.
  const chip = page.getByRole("radio", { name: layoutName, exact: true });

  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (await chip.isVisible().catch(() => false)) {
      await chip.click();
      return;
    }
    const open = await details.evaluate((el) => (el as HTMLDetailsElement).open).catch(() => false);
    if (!open) await summary.click({ timeout: 5_000 }).catch(() => { /* coba putaran berikutnya */ });
    else if (await toggle.isVisible().catch(() => false)) {
      await toggle.click({ timeout: 5_000 }).catch(() => { /* coba putaran berikutnya */ });
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`chip layout "${layoutName}" tidak muncul setelah panel tema & layout dibuka`);
}

for (const layoutName of REPRESENTATIVE_LAYOUTS) {
  test(`export JPG+PNG+PDF pada layout "${layoutName}" tanpa error (3:4 & auto)`, async ({ page }) => {
    test.setTimeout(300_000); // 9x rasterisasi + font embed butuh waktu

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    // ── Seed dummy & buka halaman laporan ────────────────────────────────
    // Tunggu **sinyal** seed, bukan tidur 4 detik (lihat `bukaDenganDataBersih`).
    const { pesan, selesai } = await bukaDenganDataBersih(page, { paksa: true });
    expect(selesai, `seed DEV tidak selesai. Jejak konsol terakhir: ${ringkasKonsol(pesan)}`).toBe(true);

    const andiId = await page.evaluate(async () => {
      const mod = await import("/src/db/repos.ts");
      const students = await mod.listStudents();
      const andi = students.find((s: { name: string }) => s.name === "Andi Pratama");
      return andi?.id ?? "";
    });
    expect(andiId).toBeTruthy();

    await page.goto("/report");
    await closeChangelog(page);
    await page.locator('input[type="month"]').fill("2026-06"); // seed: sesi Maret–Juni 2026
    await page.locator("select").first().selectOption(andiId);
    // **Sengaja memakai Andi**: data seed memuat laporan Juni miliknya, dan yang
    // diuji adalah mengganti layout laporan itu. Menunggu tombolnya siap untuk
    // murid yang sudah dipilih — bukan mencari murid lain.
    //
    // Sebelumnya baris ini memanggil `pilihMuridYangBisaDirekap(page)`, yang
    // berpindah ke murid pertama yang tombolnya menyala (mis. Bella) sehingga
    // layout diuji pada laporan murid yang salah, dan hasilnya bergantung pada
    // urutan murid. Sekarang muridnya tetap Andi, dan bila tombolnya tidak siap
    // pesan gagalnya menyebut kode keputusan dari jejak layar Laporan.
    await pilihMuridDanTungguSiap(page, andiId);
    await page.getByRole("button", { name: /Buat Laporan|Update Laporan/ }).click();
    await expect(page.locator("[data-report-page]").first()).toBeVisible({ timeout: 10_000 });
    // Pemilik 2026-12-30: ekspor hanya untuk laporan final; finalkan bila masih draft.
    const finalizeBtn = page.getByRole("button", { name: "Finalkan Laporan" });
    if (await finalizeBtn.isVisible().catch(() => false)) {
      await finalizeBtn.click();
      await expect(page.getByRole("button", { name: "Update Laporan" })).toBeVisible({ timeout: 10_000 });
    }

    // ── Ganti layout via chip susunan di panel desain ───────────────────
    // Chip susunan hanya terlihat setelah panel `<details>` terbuka DAN chip
    // "Susunan" ditekan — `pickLayout` menangani keduanya dengan memeriksa
    // keadaan sebenarnya (lihat catatan di helper itu).
    await pickLayout(page, layoutName);
    await expect(page.getByText("Layout diganti!")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("[data-report-export-root] [data-report-page]").first()).toBeVisible({ timeout: 15_000 });

    // ── Export JPG (rasio 3:4) ───────────────────────────────────────────
    const jpgBtn = page.getByRole("button", { name: /JPG/ });
    let downloadPromise = page.waitForEvent("download", { timeout: 120_000 });
    await jpgBtn.click();
    const jpgDownload = await downloadPromise;
    expect(jpgDownload.suggestedFilename()).toMatch(/\.jpg$/);
    await expect(jpgBtn).toBeEnabled({ timeout: 120_000 }); // exporting selesai

    // ── Export PNG (rasio 3:4) ───────────────────────────────────────────
    const pngBtn = page.getByRole("button", { name: /PNG/ });
    downloadPromise = page.waitForEvent("download", { timeout: 120_000 });
    await pngBtn.click();
    const pngDownload = await downloadPromise;
    expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);
    await expect(pngBtn).toBeEnabled({ timeout: 120_000 });

    // ── Export PDF (rasio auto — hook memaksa auto lalu restore) ─────────
    const pdfBtn = page.getByRole("button", { name: /PDF/ });
    downloadPromise = page.waitForEvent("download", { timeout: 120_000 });
    await pdfBtn.click();
    const pdfDownload = await downloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);
    await expect(pdfBtn).toBeEnabled({ timeout: 120_000 });

    // ── Tidak boleh gagal / crash ────────────────────────────────────────
    await expect(page.getByText(/Gagal ekspor/)).toHaveCount(0);
    expect(pageErrors, pageErrors.join(" | ")).toEqual([]);
  });
}
