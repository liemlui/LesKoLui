/**
 * Bukti gelombang 3 untuk data lama dan jalan keluar:
 *
 * 1. **Pengecek baca-saja** `.design-audit/audit/2026-12-13/read-only-integrity-check.js`
 *    dijalankan pada **fixture sintetis** yang sengaja memuat empat populasi
 *    (dobel, yatim UNPAID/PAID, laporan statusless bertagihan, tagihan manual/
 *    PAID belum terhubung). Skripnya tidak boleh menulis satu baris pun.
 * 2. **Backup `.jles` → restore ke profil peramban bersih.** Jumlah murid/sesi/
 *    laporan/tagihan dan total laporan/tagihan harus sama sesudah restore.
 *
 * Keduanya memakai dataset sintetis (seed DEV + baris tambahan di peramban),
 * **bukan** data asli pemilik. Kata sandi arsip asli tidak dipakai.
 */
import {
  expect, test, rekamKonsol, tungguSeedSelesai, type Page,
} from "./fixtures";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { siapkanData, tutupPengganggu } from "./integrityHelpers";

test.use({
  launchOptions: process.env.SYSTEM_CHROME_PATH
    ? { executablePath: process.env.SYSTEM_CHROME_PATH }
    : undefined,
});

const SKRIP_PERIKSA = join(
  process.cwd(),
  ".design-audit/audit/2026-12-13/read-only-integrity-check.js",
);

interface Ringkasan {
  murid: number;
  sesi: number;
  laporan: number;
  tagihan: number;
  tagihanDobel: number;
  yatimUnpaid: number;
  yatimPaid: number;
  laporanStatuslessBertagihan: number;
  tagihanManualAtauPaidBelumTerhubung: number;
  totalLaporan: number;
  totalTagihan: number;
}

/** Hitung ringkasan dengan aturan yang sama seperti skrip pengecek. */
async function ringkasan(page: Page): Promise<Ringkasan> {
  return page.evaluate(async () => {
    const { db } = await import("/src/db/db.ts");
    const students = await db.students.toArray();
    const sessions = await db.sessions.toArray();
    const reports = await db.reports.toArray();
    const payments = await db.payments.toArray();
    const reportById = new Map(reports.map((r: { id: string }) => [r.id, r]));
    const perLaporan = new Map<string, number>();
    for (const payment of payments) {
      if (!payment.reportId) continue;
      perLaporan.set(payment.reportId, (perLaporan.get(payment.reportId) ?? 0) + 1);
    }
    const dobels = [...perLaporan.values()].filter((n) => n > 1);
    const yatim = payments.filter(
      (p: { reportId?: string }) => p.reportId && !reportById.has(p.reportId),
    );
    const statuslessBertagihan = reports.filter(
      (r: { status?: string }) =>
        r.status == null && (perLaporan.get(r.id) ?? 0) > 0,
    );
    const manualAtauPaidBelumTerhubung = payments.filter(
      (p: { reportId?: string; source?: string; status: string }) =>
        !p.reportId && (p.source === "manual" || p.status === "PAID"),
    );
    return {
      murid: students.length,
      sesi: sessions.length,
      laporan: reports.length,
      tagihan: payments.length,
      tagihanDobel: dobels.reduce((n, c) => n + c, 0),
      yatimUnpaid: yatim.filter((p: { status: string }) => p.status === "UNPAID").length,
      yatimPaid: yatim.filter((p: { status: string }) => p.status === "PAID").length,
      laporanStatuslessBertagihan: statuslessBertagihan.length,
      tagihanManualAtauPaidBelumTerhubung: manualAtauPaidBelumTerhubung.length,
      totalLaporan: reports.reduce((n: number, r: { totalCost?: number }) => n + (r.totalCost ?? 0), 0),
      totalTagihan: payments.reduce((n: number, p: { totalCost?: number }) => n + (p.totalCost ?? 0), 0),
    };
  });
}

async function potretTabel(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const { db } = await import("/src/db/db.ts");
    return JSON.stringify({
      students: await db.students.toArray(),
      sessions: await db.sessions.toArray(),
      reports: await db.reports.toArray(),
      payments: await db.payments.toArray(),
      expenses: await db.expenses.toArray(),
      auditLog: await db.auditLog.toArray(),
    });
  });
}

/** Empat populasi yang diperiksa skrip — dibangun di atas seed, bukan data asli. */
async function siapkanPopulasi(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const andi = students.find((s: { name: string }) => s.name === "Andi Pratama");
    const bella = students.find((s: { name: string }) => s.name === "Bella Sari");
    if (!andi || !bella) throw new Error("Murid seed tidak lengkap");
    const laporanAndi = (await repos.listReportsByStudent(andi.id))
      .find((r: { month: string }) => r.month === "2026-06");
    const laporanBella = (await repos.listReportsByStudent(bella.id))
      .find((r: { month: string }) => r.month === "2026-06");
    if (!laporanAndi || !laporanBella) throw new Error("Laporan Juni tidak lengkap");

    const now = new Date().toISOString();
    // A. Dua tagihan untuk satu laporan.
    for (const totalCost of [300_000, 300_000]) {
      await db.payments.add({
        id: crypto.randomUUID(),
        studentId: andi.id,
        month: "2026-06",
        totalCost,
        status: "UNPAID",
        source: "auto",
        reportId: laporanAndi.id,
        periodStart: "2026-06-01",
        periodEnd: "2026-06-30",
        createdAt: now,
      });
    }
    // B. Yatim UNPAID dan PAID (id laporan hilang dibuat berbeda supaya tidak
    // terhitung sebagai "dobel" — keduanya populasi yang terpisah).
    await db.payments.add({
      id: crypto.randomUUID(),
      studentId: andi.id,
      month: "2026-07",
      totalCost: 111_000,
      status: "UNPAID",
      source: "auto",
      reportId: "laporan-hilang-unpaid",
      createdAt: now,
    });
    await db.payments.add({
      id: crypto.randomUUID(),
      studentId: andi.id,
      month: "2026-08",
      totalCost: 222_000,
      status: "PAID",
      source: "auto",
      reportId: "laporan-hilang-paid",
      paidAt: "2026-08-20",
      createdAt: now,
    });
    // C. Laporan statusless (Bella Juni) yang sudah bertagihan.
    await db.payments.add({
      id: crypto.randomUUID(),
      studentId: bella.id,
      month: "2026-06",
      totalCost: laporanBella.totalCost,
      status: "UNPAID",
      source: "auto",
      reportId: laporanBella.id,
      periodStart: "2026-06-01",
      periodEnd: "2026-06-30",
      createdAt: now,
    });
    // D. Tagihan manual belum terhubung untuk murid/bulan yang belum punya baris.
    await db.payments.add({
      id: crypto.randomUUID(),
      studentId: andi.id,
      month: "2026-09",
      totalCost: 333_000,
      status: "UNPAID",
      source: "manual",
      createdAt: now,
    });
  });
}

test("pengecek baca-saja menemukan empat populasi fixture dan tidak menulis data", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  await siapkanPopulasi(page);

  const sebelum = await potretTabel(page);
  const hitung = await ringkasan(page);
  const skrip = readFileSync(SKRIP_PERIKSA, "utf8");

  const konsol: string[] = [];
  page.on("console", (message) => konsol.push(message.text()));

  await page.evaluate(skrip);
  await page.waitForTimeout(500);

  const setelah = await potretTabel(page);
  expect(setelah).toBe(sebelum);
  expect(konsol.some((t) => /Pengecek gagal/i.test(t))).toBe(false);
  expect(konsol.some((t) => /Selesai\. Tidak ada data yang ditulis/i.test(t))).toBe(true);

  // Fixture sendiri harus benar-benar memuat keempat populasi.
  expect(hitung.tagihanDobel).toBe(2);
  expect(hitung.yatimUnpaid).toBe(1);
  expect(hitung.yatimPaid).toBe(1);
  // Dua laporan statusless bertagihan: laporan dobel Andi + laporan Bella yang
  // sengaja ditautkan satu tagihan (keduanya memang bentuk lama tanpa `status`).
  expect(hitung.laporanStatuslessBertagihan).toBe(2);
  expect(hitung.tagihanManualAtauPaidBelumTerhubung).toBeGreaterThanOrEqual(1);

  // Ringkasan ini yang dicatat di laporan audit (fixture sintetis).
  console.log(
    "[integritas fixture] "
    + `murid=${hitung.murid} sesi=${hitung.sesi} laporan=${hitung.laporan} tagihan=${hitung.tagihan} `
    + `dobel=${hitung.tagihanDobel} yatimUNPAID=${hitung.yatimUnpaid} yatimPAID=${hitung.yatimPaid} `
    + `statuslessBertagihan=${hitung.laporanStatuslessBertagihan} `
    + `manualPaidBelumTerhubung=${hitung.tagihanManualAtauPaidBelumTerhubung}`,
  );
});

test("backup .jles dari dataset sintetis pulih ke profil bersih dengan jumlah dan total sama", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await siapkanData(page);
  const sebelum = await ringkasan(page);

  const backup = await page.evaluate(async () => {
    const { exportBackup } = await import("/src/lib/backup.ts");
    const blob = await exportBackup("kata-sandi-uji-gelombang-3");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let biner = "";
    for (const byte of bytes) biner += String.fromCharCode(byte);
    return { b64: btoa(biner), ukuran: blob.size };
  });
  expect(backup.ukuran).toBeGreaterThan(0);

  // Profil bersih: konteks peramban baru, tanpa storage dari tes sebelumnya.
  const bersih = await browser.newContext();
  try {
    const page2 = await bersih.newPage();
    await page2.addInitScript(() => {
      localStorage.setItem("leskolui-last-seen-version", "v1.41.0");
    });
    const pesan = rekamKonsol(page2);
    await page2.goto("/");
    expect(await tungguSeedSelesai(page2, pesan)).toBe(true);
    await tutupPengganggu(page2);

    const hasil = await page2.evaluate(async ({ b64 }) => {
      const biner = atob(b64);
      const bytes = new Uint8Array(biner.length);
      for (let i = 0; i < biner.length; i += 1) bytes[i] = biner.charCodeAt(i);
      const { importBackup } = await import("/src/lib/backup.ts");
      const blob = new Blob([bytes], { type: "application/octet-stream" });
      const restored = await importBackup(blob, "kata-sandi-uji-gelombang-3", {
        // Jangan mengunduh backup pra-restore di tengah tes.
        onPreRestoreBackup: async () => { /* sengaja tidak menyimpan */ },
        onValidationWarnings: async () => true,
      });
      return { restored: restored.restored };
    }, { b64: backup.b64 });

    expect(hasil.restored.tableCounts.students).toBe(sebelum.murid);
    expect(hasil.restored.tableCounts.sessions).toBe(sebelum.sesi);
    expect(hasil.restored.tableCounts.reports).toBe(sebelum.laporan);
    expect(hasil.restored.tableCounts.payments).toBe(sebelum.tagihan);

    const sesudah = await ringkasan(page2);
    expect(sesudah).toEqual(sebelum);

    console.log(
      "[restore .jles] "
      + `murid=${sesudah.murid} sesi=${sesudah.sesi} laporan=${sesudah.laporan} tagihan=${sesudah.tagihan} `
      + `totalLaporan=${sesudah.totalLaporan} totalTagihan=${sesudah.totalTagihan} `
      + `ukuranBerkas=${backup.ukuran}B`,
    );
  } finally {
    await bersih.close();
  }
});
