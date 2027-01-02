import { test, expect } from "./fixtures";
import { bukaGerbangPin, siapkanData, tutupPengganggu } from "./integrityHelpers";

/**
 * Penjaga perbaikan aksesibilitas audit 2027-01-02 (disetujui pemilik):
 * kontras placeholder/sumbu grafik, fokus input terlihat, kontrol utama 44 px.
 */

test("placeholder dan fokus input lolos kontras", async ({ page }) => {
  await siapkanData(page);
  await page.goto("/students");
  await tutupPengganggu(page);
  await page.getByRole("button", { name: /Tambah Murid/ }).click();
  const phone = page.locator("#phone");
  await phone.click();
  const hasil = await page.evaluate(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    const baca = (css: string) => {
      ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data; return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    };
    const lum = (c: { r: number; g: number; b: number }) => {
      const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const el = document.querySelector("#phone") as HTMLElement;
    const cs = getComputedStyle(el);
    const ph = getComputedStyle(el, "::placeholder");
    const fg = baca(ph.color);
    const bg = baca(cs.backgroundColor);
    const campur = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
    const l1 = lum(campur), l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return {
      placeholderRatio: Math.round(ratio * 100) / 100,
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
      boxShadow: cs.boxShadow,
    };
  });
  expect(hasil.placeholderRatio, JSON.stringify(hasil)).toBeGreaterThanOrEqual(4.5);
  expect(hasil.outlineStyle, JSON.stringify(hasil)).not.toBe("none");
  expect(parseFloat(hasil.outlineWidth)).toBeGreaterThanOrEqual(2);
});

test("teks sumbu grafik lolos kontras 4,5:1", async ({ page }) => {
  await siapkanData(page);
  await page.goto("/payments?tab=ringkasan");
  await tutupPengganggu(page);
  await bukaGerbangPin(page);
  await page.waitForTimeout(1500);
  const hasil = await page.evaluate(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    const baca = (css: string) => {
      ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data; return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    };
    const lum = (c: { r: number; g: number; b: number }) => {
      const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const putih = { r: 255, g: 255, b: 255, a: 1 };
    const texts = Array.from(document.querySelectorAll("svg text"));
    const jelek: Array<Record<string, unknown>> = [];
    for (const t of texts) {
      const txt = (t.textContent || "").trim();
      if (!txt) continue;
      const fill = getComputedStyle(t).fill;
      if (!fill || fill === "none") continue;
      const fg = baca(fill);
      const fgGabung = { r: fg.r * fg.a + putih.r * (1 - fg.a), g: fg.g * fg.a + putih.g * (1 - fg.a), b: fg.b * fg.a + putih.b * (1 - fg.a) };
      const l1 = lum(fgGabung), l2 = lum(putih);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      if (ratio < 4.5) jelek.push({ text: txt.slice(0, 30), fill, ratio: Math.round(ratio * 100) / 100 });
    }
    return { count: texts.length, jelek };
  });
  expect(hasil.count, "tidak ada teks SVG — grafik tidak ditemukan").toBeGreaterThan(0);
  expect(hasil.jelek, JSON.stringify(hasil.jelek)).toEqual([]);
});

test("kontrol utama minimal 44 px", async ({ page }) => {
  await siapkanData(page);
  await page.goto("/students");
  await tutupPengganggu(page);
  const tambah = page.getByRole("button", { name: /Tambah Murid/ });
  const boxTambah = await tambah.boundingBox();
  expect(boxTambah?.height ?? 0, "Tambah Murid").toBeGreaterThanOrEqual(44);

  await page.goto("/capture");
  await tutupPengganggu(page);
  const lanjut = page.getByRole("button", { name: "Lanjut →" });
  const boxLanjut = await lanjut.boundingBox();
  expect(boxLanjut?.height ?? 0, "Lanjut →").toBeGreaterThanOrEqual(44);
});
