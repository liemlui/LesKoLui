import { describe, expect, it } from "vitest";
import homeSrc from "../screens/home/Home.tsx?raw";
import snapshotSrc from "../screens/home/OperationalSnapshot.tsx?raw";
import weekCockpitCardSrc from "../screens/home/WeekCockpitCard.tsx?raw";
import studentsSrc from "../screens/Students.tsx?raw";
import studentDetailSrc from "../screens/StudentDetail.tsx?raw";
import sessionModalSrc from "../screens/studentDetail/SessionDetailModal.tsx?raw";
import uangBlokSrc from "../screens/studentDetail/UangBlok.tsx?raw";
import riwayatBayarSrc from "../screens/studentDetail/RiwayatPembayaran.tsx?raw";
import noteEditSrc from "../screens/studentDetail/SessionNoteEditModal.tsx?raw";
import monthlyReportSrc from "../screens/MonthlyReport.tsx?raw";
import waBillingSrc from "../lib/waBilling.ts?raw";
import invoicePresentationSrc from "../lib/invoicePresentation.ts?raw";
import auditLogSrc from "../screens/settings/AuditLogViewer.tsx?raw";
import reportPipelinePanelSrc from "../screens/monthlyReport/ReportPipelinePanel.tsx?raw";
import reportStatusPanelSrc from "../screens/monthlyReport/ReportStatusPanel.tsx?raw";
import reportScopeControlsSrc from "../screens/monthlyReport/ReportScopeControls.tsx?raw";
import reportHistoryPanelSrc from "../screens/monthlyReport/ReportHistoryPanel.tsx?raw";
import uangBerandaSrc from "../screens/uang/UangBeranda.tsx?raw";

/**
 * Penjaga regresi "satu pintu uang" — TASK-08 Langkah 6 (G2-04).
 *
 * Tes ini membaca **berkas sumber**, bukan DOM. Tujuannya cepat menangkap
 * kebocoran baru: siapa pun yang menambahkan `formatRupiah(...)` langsung di salah
 * satu layar ini akan menggagalkan tes sebelum rilis. Ini pengganti yang murah
 * untuk pemeriksaan manual `warna uang` yang tidak punya metrik runtime.
 *
 * Dua pengecualian yang SAH dan karena itu diizinkan:
 * 1. baris ber-komentar `money-safe` — mis. pesan validasi yang memakai konstanta
 *    batas tarif (`MAX_HOURLY_RATE`), bukan nominal tutor;
 * 2. berkas pembuat pesan keluar (`waBilling`, `invoicePresentation`) yang WAJIB
 *    memuat nominal asli — masking di sana akan merusak pesan tagihan ke orang tua.
 */
const GATED = {
  "Detail murid": studentDetailSrc,
  "Modal detail sesi": sessionModalSrc,
  "Blok uang murid": uangBlokSrc,
  "Riwayat pembayaran murid": riwayatBayarSrc,
  "Modal catatan & biaya sesi": noteEditSrc,
  "Laporan bulanan": monthlyReportSrc,
  "Panel siklus laporan": reportPipelinePanelSrc,
  "Panel status laporan": reportStatusPanelSrc,
  "Pemilih cakupan laporan": reportScopeControlsSrc,
  "Riwayat laporan": reportHistoryPanelSrc,
  "Riwayat Aktivitas": auditLogSrc,
  "Beranda Uang": uangBerandaSrc,
};

const NO_MONEY_AT_ALL = {
  "Beranda": homeSrc,
  "Ringkasan operasional Beranda": snapshotSrc,
  "Cockpit mingguan Beranda": weekCockpitCardSrc,
  "Daftar murid": studentsSrc,
};

/** Baris yang menampilkan uang TANPA token gerbang dan tanpa alasan `money-safe`. */
function unguardedMoneyLines(src: string): string[] {
  return src
    .split("\n")
    .map((line, i) => ({ line: line.trim(), n: i + 1 }))
    .filter(({ line }) => {
      if (line.includes("money-safe")) return false;
      if (/formatRupiah\(/.test(line)) return true;
      if (/formatRupiahDisplay\(/.test(line)) {
        return !/formatRupiahDisplay\([^\n]*,\s*(?:money\.visible|moneyVisible)\s*\)/.test(line);
      }
      return false;
    })
    .map(({ line, n }) => `${n}: ${line}`);
}

describe("satu pintu uang — layar yang menampilkan uang wajib lewat gerbang", () => {
  for (const [name, src] of Object.entries(GATED)) {
    it(`${name}: angka uang lewat MaskedMoney/useMoneyVisible, tanpa formatRupiah langsung`, () => {
      expect(src, `${name} tidak memakai gerbang uang sama sekali`).toMatch(/MaskedMoney|useMoneyVisible|formatRupiahDisplay/);
      expect(unguardedMoneyLines(src), `${name} menampilkan uang tanpa gerbang`).toEqual([]);
    });
  }
});

describe("pemeriksa moneyGate membedakan pemakaian yang diizinkan dan yang bocor", () => {
  it("menangkap formatRupiah langsung", () => {
    expect(unguardedMoneyLines('const teks = formatRupiah(total);')).toEqual([
      "1: const teks = formatRupiah(total);",
    ]);
  });

  it("menerima formatRupiahDisplay hanya dengan status buka dari gerbang uang", () => {
    expect(unguardedMoneyLines('const teks = formatRupiahDisplay(total, money.visible);')).toEqual([]);
    expect(unguardedMoneyLines('const teks = formatRupiahDisplay(total, moneyVisible);')).toEqual([]);
  });

  it("menolak formatRupiahDisplay yang selalu terbuka atau memakai boolean lain", () => {
    expect(unguardedMoneyLines('const teks = formatRupiahDisplay(total, true);')).toHaveLength(1);
    expect(unguardedMoneyLines('const teks = formatRupiahDisplay(total, visible);')).toHaveLength(1);
  });

  it("tetap menghormati alasan money-safe", () => {
    expect(unguardedMoneyLines('const batas = formatRupiah(MAX_HOURLY_RATE); // money-safe: batas tarif')).toEqual([]);
  });
});

describe("satu pintu uang — Beranda tidak menampilkan uang", () => {
  for (const [name, src] of Object.entries(NO_MONEY_AT_ALL)) {
    it(`${name}: tidak ada formatRupiah maupun literal "Rp"`, () => {
      expect(unguardedMoneyLines(src), `${name} menyentuh formatRupiah`).toEqual([]);
      expect(src, `${name} memuat literal nominal`).not.toMatch(/\bRp\b/);
    });
  }
});

describe("satu pintu uang — pesan keluar tetap memuat nominal asli", () => {
  it("waBilling & invoicePresentation masih memakai formatRupiah (masking dilarang di sana)", () => {
    expect(waBillingSrc).toMatch(/formatRupiah\(/);
    expect(invoicePresentationSrc).toMatch(/formatRupiah\(/);
  });
});
