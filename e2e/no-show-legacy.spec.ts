/**
 * No-show (keputusan pemilik K3, 2026-12-13).
 *
 * Yang dijaga:
 * 1. **"Tetap tagihkan" hanya untuk murid paket.** Murid bulanan tidak lagi
 *    menampilkan pilihan itu — dan kalau sheet-nya disimpan, nilainya tetap
 *    "tidak ditagihkan".
 * 2. **Daftar "periksa dulu"** hanya memuat no-show lama murid bulanan yang
 *    pernah ditandai tagih dan **belum tercakup tagihan mana pun**. No-show di
 *    laporan draf atau laporan tanpa tagihan tetap muncul; yang sudah dirujuk
 *    tagihan tidak. Tidak ada penagihan otomatis.
 */
import { expect, test } from "./fixtures";
import { masukTagihan, siapkanData, tutupPengganggu } from "./integrityHelpers";

test.use({
  launchOptions: process.env.SYSTEM_CHROME_PATH
    ? { executablePath: process.env.SYSTEM_CHROME_PATH }
    : undefined,
});

interface SesiKemarin {
  andi: string;
  citra: string;
}

/**
 * Jadwalkan satu sesi **kemarin** untuk murid bulanan dan satu untuk murid
 * paket. Sesi terlewat (SCHEDULED dengan tanggal lewat) yang membuka sheet
 * "Kelola sesi terlewat" — di sanalah aksi "Tidak hadir" hidup; sesi terjadwal
 * biasa hanya menawarkan "Simpan perubahan".
 */
async function siapkanSesiKemarin(
  page: Parameters<typeof siapkanData>[0],
): Promise<SesiKemarin> {
  return page.evaluate(async () => {
    const repos = await import("/src/db/repos.ts");
    const students = await repos.listStudents();
    const andi = students.find((s: { name: string }) => s.name === "Andi Pratama");
    const citra = students.find((s: { name: string }) => s.name === "Citra Dewanti");
    if (!andi || !citra) throw new Error("Murid seed tidak lengkap");
    const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" })
      .format(new Date());
    // Buang jadwal terlewat bawaan seed supaya daftar "Perlu Perhatian" hanya
    // berisi dua sesi yang diuji (kalau tidak, keduanya bisa jatuh ke halaman 2).
    const { db } = await import("/src/db/db.ts");
    const lampau = await db.sessions
      .where("date").below(hariIni)
      .and((s: { status: string }) => s.status === "SCHEDULED")
      .toArray();
    if (lampau.length > 0) {
      await db.sessions.bulkDelete(lampau.map((s: { id: string }) => s.id));
    }
    const kemarinDate = new Date(`${hariIni}T12:00:00Z`);
    kemarinDate.setUTCDate(kemarinDate.getUTCDate() - 1);
    const kemarin = kemarinDate.toISOString().slice(0, 10);
    const a = await repos.scheduleSession({
      studentId: andi.id, date: kemarin, time: "09:00", durationHours: 1,
    });
    const c = await repos.scheduleSession({
      studentId: citra.id, date: kemarin, time: "11:00", durationHours: 1,
    });
    return { andi: a, citra: c };
  });
}

/** No-show sintetis + laporan (draf / bertagihan) untuk menguji daftar "periksa dulu". */
async function siapkanNoShowLama(
  page: Parameters<typeof siapkanData>[0],
): Promise<void> {
  await page.evaluate(async () => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const andi = students.find((s: { name: string }) => s.name === "Andi Pratama");
    const citra = students.find((s: { name: string }) => s.name === "Citra Dewanti");
    if (!andi || !citra) throw new Error("Murid seed tidak lengkap");

    const now = new Date().toISOString();
    const sesi = (
      id: string,
      studentId: string,
      date: string,
      alasan: string,
      cost: number,
    ) => ({
      id,
      studentId,
      date,
      time: "10:00",
      durationHours: 2,
      subjects: ["Mathematics AA"],
      shortNote: "",
      status: "NO_SHOW" as const,
      noShowBillable: true,
      statusReason: alasan,
      rateSnapshot: 250_000,
      cost,
      createdAt: now,
      updatedAt: now,
    });

    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    const c = crypto.randomUUID();
    const paket = crypto.randomUUID();
    await db.sessions.bulkAdd([
      sesi(a, andi.id, "2026-09-01", "periksa-A", 500_000),
      sesi(b, andi.id, "2026-09-02", "periksa-B", 500_000),
      sesi(c, andi.id, "2026-09-03", "periksa-C", 500_000),
      sesi(paket, citra.id, "2026-09-04", "periksa-paket", 400_000),
    ]);

    const dasarLaporan = {
      studentId: andi.id,
      month: "2026-09",
      periodStart: "2026-09-01",
      periodEnd: "2026-09-30",
      templateKey: { themeId: "blue", layoutId: "cards" },
      summaryText: "",
      totalHours: 2,
      totalCost: 500_000,
      createdAt: now,
    };

    // B — laporan DRAF tanpa tagihan: no-show belum tercakup → tetap tampil.
    await db.reports.add({
      ...dasarLaporan,
      id: crypto.randomUUID(),
      status: "draft" as const,
      sessionIds: [b],
    });

    // C — laporan dengan tagihan yang menunjuk laporan: sudah tercakup → tidak tampil.
    const laporanC = crypto.randomUUID();
    await db.reports.add({
      ...dasarLaporan,
      id: laporanC,
      status: "confirmed" as const,
      sessionIds: [c],
    });
    await db.payments.add({
      id: crypto.randomUUID(),
      studentId: andi.id,
      month: "2026-09",
      totalCost: 500_000,
      status: "UNPAID",
      source: "auto",
      reportId: laporanC,
      periodStart: "2026-09-01",
      periodEnd: "2026-09-30",
      createdAt: now,
    });
  });
}

test("'Tetap tagihkan' hanya tampil untuk murid paket", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  const sesi = await siapkanSesiKemarin(page);

  await page.reload();
  await tutupPengganggu(page);

  // ── Murid bulanan: tidak ada pilihan tagih ──
  const inbox = page.locator('section[aria-labelledby="attention-inbox-title"]');
  const barisAndi = inbox.getByText("Andi Pratama", { exact: true }).locator("xpath=../..");
  await barisAndi.getByRole("button", { name: "Atur", exact: true }).click();
  const sheetBulanan = page.getByRole("dialog", { name: /Kelola sesi/ });
  await expect(sheetBulanan).toBeVisible({ timeout: 20_000 });
  await sheetBulanan.getByRole("button", { name: "Tidak hadir", exact: true }).click();
  await expect(sheetBulanan.getByText("Kebijakan tagihan", { exact: true })).toBeHidden();
  await expect(sheetBulanan.getByRole("button", { name: "Tetap tagihkan" })).toBeHidden();
  await sheetBulanan.getByRole("button", { name: "Tutup panel" }).click();
  await expect(sheetBulanan).toBeHidden();

  // ── Murid paket: pilihan tagih tampil dan tersimpan ──
  const barisCitra = inbox.getByText("Citra Dewanti", { exact: true }).locator("xpath=../..");
  await barisCitra.getByRole("button", { name: "Atur", exact: true }).click();
  const sheetPaket = page.getByRole("dialog", { name: /Kelola sesi/ });
  await expect(sheetPaket).toBeVisible({ timeout: 20_000 });
  await sheetPaket.getByRole("button", { name: "Tidak hadir", exact: true }).click();
  await expect(sheetPaket.getByText("Kebijakan tagihan", { exact: true })).toBeVisible();
  await sheetPaket.getByRole("button", { name: "Tetap tagihkan" }).click();
  await expect(sheetPaket.getByText(/masuk ke tagihan bulan berjalan/)).toBeVisible();
  await sheetPaket.getByRole("button", { name: "Tidak hadir", exact: true }).last().click();
  await expect(page.getByText("Tidak hadir ditandai - tetap ditagihkan.")).toBeVisible({
    timeout: 20_000,
  });

  const tersimpan = await page.evaluate(async ({ sessionId }) => {
    const { db } = await import("/src/db/db.ts");
    const row = await db.sessions.get(sessionId);
    return row
      ? { status: row.status as string, billable: row.noShowBillable ?? false }
      : null;
  }, { sessionId: sesi.citra });
  expect(tersimpan).toEqual({ status: "NO_SHOW", billable: true });
});

test("daftar 'periksa dulu' hanya memuat no-show yang belum tercakup tagihan", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  await siapkanNoShowLama(page);

  await masukTagihan(page);

  const section = page.locator('section[aria-labelledby="legacy-noshow-title"]');
  await expect(section).toBeVisible({ timeout: 30_000 });
  await expect(section.getByRole("heading", { name: "No-show lama — periksa dulu" })).toBeVisible();
  await expect(section.locator("li")).toHaveCount(2);

  // A (tanpa laporan) dan B (laporan draf tanpa tagihan) muncul.
  await expect(section.getByText("periksa-A")).toBeVisible();
  await expect(section.getByText("periksa-B")).toBeVisible();
  // C sudah dirujuk tagihan, dan Citra murid paket → tidak masuk daftar.
  await expect(section.getByText("periksa-C")).toHaveCount(0);
  await expect(section.getByText("periksa-paket")).toHaveCount(0);
  await expect(section).toContainText("tidak menagih otomatis");
});
