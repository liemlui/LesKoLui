/**
 * Integritas tagihan laporan (keputusan pemilik K1 · K2 · K6, 2026-12-13).
 *
 * Dua alur yang dijaga di sini hanya bisa dibuktikan di peramban:
 *
 * 1. **Satu laporan dua tagihan.** Aplikasi tidak lagi membuat duplikat, jadi
 *    duplikatnya dibuat sebagai fixture sintetis. Yang diuji: kedua baris
 *    tampil berdampingan dengan badge "Duplikat", **Koreksi duplikat** meminta
 *    PIN, baris terpilih hilang dari daftar aktif, dan **Pulihkan** ditolak
 *    selama tagihan lain untuk laporan yang sama masih ada.
 * 2. **Keputusan tagihan manual/PAID belum terhubung.** Klik "Buat Tagihan"
 *    tidak boleh langsung menerbitkan tagihan kedua; tutor memilih (a) sudah
 *    tercakup, (b) buat tagihan terpisah, atau tautkan. Tautkan hanya mengisi
 *    `reportId` — nominal, status, dan periode tagihan lama tidak berubah.
 */
import { expect, test } from "./fixtures";
import {
  bukaHalaman, konfirmasiPin, masukTagihan, siapkanData,
} from "./integrityHelpers";

test.use({
  launchOptions: process.env.SYSTEM_CHROME_PATH
    ? { executablePath: process.env.SYSTEM_CHROME_PATH }
    : undefined,
});

interface FixtureLaporan {
  reportId: string;
  totalCost: number;
  payments: number;
}

/** Laporan Juni Andi (statusless di seed) + dua tagihan sintetis untuk laporan itu. */
async function siapkanDuplikat(page: Parameters<typeof siapkanData>[0]): Promise<void> {
  await page.evaluate(async () => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const andi = students.find((s: { name: string }) => s.name === "Andi Pratama");
    if (!andi) throw new Error("Murid Andi Pratama tidak ada di seed");
    const reports = await repos.listReportsByStudent(andi.id);
    const juni = reports.find((r: { month: string }) => r.month === "2026-06");
    if (!juni) throw new Error("Laporan Juni Andi tidak ada di seed");
    const dasar = {
      studentId: andi.id,
      month: "2026-06",
      totalCost: juni.totalCost,
      status: "UNPAID" as const,
      source: "auto" as const,
      reportId: juni.id,
      periodStart: "2026-06-01",
      periodEnd: "2026-06-30",
      createdAt: new Date().toISOString(),
    };
    await db.payments.add({ id: crypto.randomUUID(), ...dasar });
    await db.payments.add({
      id: crypto.randomUUID(),
      ...dasar,
      createdAt: new Date().toISOString(),
    });
  });
}

/**
 * Buat laporan statusless (tanpa `status`) dari sesi DONE murid pada Juni 2026.
 * Eko dan Dewi dipakai karena keduanya punya sesi Juni dan **belum** punya
 * laporan di seed — jadi laporan ini benar-benar bentuk lama.
 */
async function siapkanLaporanStatusless(
  page: Parameters<typeof siapkanData>[0],
  namaMurid: string,
): Promise<FixtureLaporan> {
  return page.evaluate(async (nama: string) => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const murid = students.find((s: { name: string }) => s.name === nama);
    if (!murid) throw new Error(`Murid ${nama} tidak ada di seed`);
    const sesi = (await repos.listSessionsByStudentMonth(murid.id, "2026-06"))
      .filter((s: { status: string }) => s.status === "DONE");
    if (sesi.length === 0) throw new Error(`Sesi Juni ${nama} tidak ada di seed`);
    const totalHours = sesi.reduce((n: number, s: { durationHours: number }) => n + s.durationHours, 0);
    const totalCost = sesi.reduce((n: number, s: { cost: number }) => n + s.cost, 0);
    const reportId = crypto.randomUUID();
    await db.reports.add({
      id: reportId,
      studentId: murid.id,
      month: "2026-06",
      periodStart: "2026-06-01",
      periodEnd: "2026-06-30",
      sessionIds: sesi.map((s: { id: string }) => s.id),
      templateKey: { themeId: "blue", layoutId: "cards" },
      summaryText: "",
      totalHours,
      totalCost,
      createdAt: new Date().toISOString(),
      // sengaja tanpa `status` dan tanpa `billingMode`
    });
    return {
      reportId,
      totalCost,
      payments: (await db.payments.toArray()).filter(
        (p: { studentId: string }) => p.studentId === murid.id,
      ).length,
    };
  }, namaMurid);
}

test("dua tagihan satu laporan: badge, koreksi ber-PIN, dan pemulihan ditolak", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  await siapkanDuplikat(page);

  await masukTagihan(page);

  const baris = page.locator("li")
    .filter({ hasText: "Andi Pratama" })
    .filter({ hasText: "Juni 2026" });
  await expect(baris).toHaveCount(2, { timeout: 30_000 });

  await baris.first().locator("button").first().click();
  await expect(page.getByText("Duplikat: 2 tagihan", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Koreksi duplikat", exact: true }).click();
  const konfirmasi = page.getByRole("dialog", { name: "Koreksi tagihan duplikat?" });
  await expect(konfirmasi).toBeVisible();
  await expect(konfirmasi).toContainText("2 tagihan");
  await konfirmasi.getByRole("button", { name: "Koreksi duplikat", exact: true }).click();
  await konfirmasiPin(page, "Koreksi tagihan duplikat?", "Koreksi duplikat");

  await expect(page.getByText(/Tagihan duplikat Andi Pratama dikoreksi/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("Duplikat: 2 tagihan", { exact: true })).toBeHidden();
  await expect(baris).toHaveCount(1);

  // Snapshot pembatalan lahir dari koreksi duplikat — labelnya terlihat.
  const section = page.locator('section[aria-labelledby="cancelled-invoices-title"]');
  await expect(section).toBeVisible();
  await expect(section.getByText(/koreksi duplikat/)).toBeVisible();
  await expect(section.getByText(/snapshot lama/)).toBeHidden();

  // Pulihkan ditolak selama tagihan lain masih menunjuk laporan yang sama.
  await section.getByRole("button", { name: "Pulihkan tagihan" }).click();
  const pulih = page.getByRole("dialog", { name: "Pulihkan tagihan yang dibatalkan?" });
  await expect(pulih).toBeVisible();
  await pulih.getByRole("button", { name: "Pulihkan", exact: true }).click();
  await konfirmasiPin(page, "Pulihkan tagihan yang dibatalkan?", "Pulihkan");
  await expect(page.getByText(/Gagal: Tidak dapat dipulihkan/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(section.getByRole("button", { name: "Pulihkan tagihan" })).toBeVisible();
});

test("tagihan manual/PAID belum terhubung: (a) tidak menambah baris, (b) menambah satu baris", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  const fixture = await siapkanLaporanStatusless(page, "Eko Firmansyah");

  await bukaHalaman(page, `/report?reportId=${encodeURIComponent(fixture.reportId)}`);
  const tombolTagih = page.getByRole("button", { name: "Buat Tagihan dari Sesi Ini" });
  await expect(tombolTagih).toBeVisible({ timeout: 30_000 });

  // Klik pertama TIDAK boleh menerbitkan tagihan; harus muncul keputusan.
  await tombolTagih.click();
  const keputusan = page.getByRole("dialog", { name: "Pilih tagihan untuk laporan" });
  await expect(keputusan).toBeVisible({ timeout: 20_000 });
  await expect(keputusan.getByText("Sudah ada tagihan lain")).toBeVisible();
  // Nominal di layar laporan mengikuti gerbang uang; yang dibuktikan di sini
  // adalah identitas tagihan lama, bukan angkanya (angka diuji di unit test).
  await expect(keputusan.getByText(/Manual · Lunas/)).toBeVisible();

  await keputusan.getByRole("button", { name: /Sudah tercakup/ }).click();
  await expect(page.getByText(/Tidak ada tagihan baru dibuat/)).toBeVisible();
  await expect(keputusan).toBeHidden();

  const sesudahCakup = await page.evaluate(async ({ reportId, nama }) => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const murid = students.find((s: { name: string }) => s.name === nama);
    const report = await db.reports.get(reportId);
    return {
      payments: (await db.payments.toArray()).filter(
        (p: { studentId: string }) => p.studentId === murid?.id,
      ).length,
      status: report?.status ?? null,
      linked: (await repos.listPaymentsByReport(reportId)).length,
    };
  }, { reportId: fixture.reportId, nama: "Eko Firmansyah" });
  expect(sesudahCakup).toEqual({ payments: fixture.payments, status: null, linked: 0 });

  // Pilihan (b): satu tagihan terpisah; tagihan manual lama tidak berubah.
  await tombolTagih.click();
  await expect(keputusan).toBeVisible();
  await keputusan.getByRole("button", { name: "Buat tagihan terpisah" }).click();
  await expect(page.getByText(/Tagihan berhasil dibuat dari laporan ini/)).toBeVisible({
    timeout: 20_000,
  });

  const sesudahTerpisah = await page.evaluate(async ({ reportId, nama }) => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const murid = students.find((s: { name: string }) => s.name === nama);
    const semua = (await db.payments.toArray())
      .filter((p: { studentId: string }) => p.studentId === murid?.id);
    const report = await db.reports.get(reportId);
    const manual = semua.find((p: { reportId?: string }) => !p.reportId);
    return {
      jumlah: semua.length,
      linked: (await repos.listPaymentsByReport(reportId)).length,
      status: report?.status ?? null,
      manual: manual
        ? {
          totalCost: manual.totalCost,
          status: manual.status,
          paidAt: manual.paidAt ?? null,
          source: manual.source ?? null,
        }
        : null,
      audit: (await db.auditLog.toArray()).map((e: { action: string }) => e.action),
    };
  }, { reportId: fixture.reportId, nama: "Eko Firmansyah" });

  expect(sesudahTerpisah.jumlah).toBe(fixture.payments + 1);
  expect(sesudahTerpisah.linked).toBe(1);
  // Laporan statusless dimaterialkan menjadi final eksplisit saat tagihan terbit.
  expect(sesudahTerpisah.status).toBe("confirmed");
  expect(sesudahTerpisah.manual).toEqual({
    totalCost: 450_000,
    status: "PAID",
    paidAt: "2026-06-06",
    source: "manual",
  });
  expect(sesudahTerpisah.audit).toContain("report.confirm");
  expect(sesudahTerpisah.audit).toContain("payment.issue");
});

test("tautkan tagihan lama hanya mengisi reportId tanpa mengubah nominal/status", async ({ page }) => {
  test.setTimeout(120_000);
  await siapkanData(page);
  const fixture = await siapkanLaporanStatusless(page, "Dewi Anggraini");

  const manualId = await page.evaluate(async (nama: string) => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const murid = students.find((s: { name: string }) => s.name === nama);
    if (!murid) throw new Error("Murid tidak ada");
    const id = crypto.randomUUID();
    await db.payments.add({
      id,
      studentId: murid.id,
      month: "2026-06",
      totalCost: 123_000,
      status: "UNPAID",
      source: "manual",
    });
    return id;
  }, "Dewi Anggraini");

  await bukaHalaman(page, `/report?reportId=${encodeURIComponent(fixture.reportId)}`);
  const tombolTagih = page.getByRole("button", { name: "Buat Tagihan dari Sesi Ini" });
  await expect(tombolTagih).toBeVisible({ timeout: 30_000 });
  await tombolTagih.click();

  const keputusan = page.getByRole("dialog", { name: "Pilih tagihan untuk laporan" });
  await expect(keputusan).toBeVisible();
  await keputusan.getByRole("button", { name: "Tautkan tagihan lama ke laporan ini" }).click();

  const tautkan = page.getByRole("dialog", { name: "Tautkan tagihan lama ke laporan ini?" });
  await expect(tautkan).toBeVisible();
  await expect(tautkan).toContainText("hanya kolom reportId yang diisi");
  await tautkan.getByRole("button", { name: "Tautkan", exact: true }).click();

  await expect(page.getByText(/Tagihan lama ditautkan ke laporan ini/)).toBeVisible({
    timeout: 20_000,
  });

  const hasil = await page.evaluate(async ({ paymentId, reportId, nama }) => {
    const repos = await import("/src/db/repos.ts");
    const { db } = await import("/src/db/db.ts");
    const students = await repos.listStudents();
    const murid = students.find((s: { name: string }) => s.name === nama);
    const payment = await db.payments.get(paymentId);
    const report = await db.reports.get(reportId);
    return {
      payment: payment
        ? {
          reportId: payment.reportId ?? null,
          totalCost: payment.totalCost,
          status: payment.status,
          source: payment.source ?? null,
          paidAt: payment.paidAt ?? null,
          dueAt: payment.dueAt ?? null,
          periodStart: payment.periodStart ?? null,
        }
        : null,
      jumlah: (await db.payments.toArray()).filter(
        (p: { studentId: string }) => p.studentId === murid?.id,
      ).length,
      status: report?.status ?? null,
      linked: (await repos.listPaymentsByReport(reportId)).length,
    };
  }, { paymentId: manualId, reportId: fixture.reportId, nama: "Dewi Anggraini" });

  expect(hasil.payment).toEqual({
    reportId: fixture.reportId,
    totalCost: 123_000,
    status: "UNPAID",
    source: "manual",
    paidAt: null,
    dueAt: null,
    periodStart: null,
  });
  expect(hasil.jumlah).toBe(1);
  expect(hasil.linked).toBe(1);
  expect(hasil.status).toBe("confirmed");
});
