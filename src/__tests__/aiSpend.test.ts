import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../db/types";
import {
  FITUR_TANPA_LABEL,
  HARI_MINIM_PROYEKSI,
  jumlahHariBulan,
  ringkasAiSpend,
} from "../lib/aiSpend";
import { hitungPemakaian } from "../lib/aiUsage";

/**
 * Tes item A (`docs/kerja/RENCANA-COCKPIT.md`).
 *
 * Yang dijaga: panel di Pengaturan tidak boleh punya arti biaya sendiri. Setiap
 * tes di bawah menuntut fungsi murni ini menuruti aturan yang sudah berlaku di
 * `aiUsage.ts` — biaya per entri lewat `biayaEntri`, batas kosong berarti tanpa
 * batas (B4), dan status "terlampaui" hanya saat batas diisi dan tersentuh.
 *
 * Batas: tes ini tidak menyentuh basis data dan tidak memeriksa jam mesin. Ia
 * memanggil fungsi murni dengan `bulan` dan `hariBerjalan` eksplisit, sehingga
 * hasilnya tidak bergantung pada kapan suite dijalankan.
 */

const BULAN = "2026-12";

function entri(over: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: "e-" + Math.random().toString(36).slice(2, 8),
    action: "ai.call",
    entityType: "ai",
    timestamp: `${BULAN}-05T03:00:00.000Z`,
    ...over,
  };
}

describe("ringkasAiSpend — komposisi biaya", () => {
  it("tanpa entri: semuanya nol dan tanpa batas", () => {
    const hasil = ringkasAiSpend({ entries: [], bulan: BULAN, hariBerjalan: 10 });
    expect(hasil.panggilan).toBe(0);
    expect(hasil.biayaIdr).toBe(0);
    expect(hasil.perFitur).toEqual([]);
    expect(hasil.status).toBe("tanpa-batas");
    expect(hasil.batasIdr).toBeUndefined();
    expect(hasil.sisaIdr).toBeUndefined();
  });

  it("menjumlahkan biaya nyata dan perkiraan per fitur", () => {
    const hasil = ringkasAiSpend({
      entries: [
        entri({ aiFeature: "Draft catatan", costIdr: 500, estimatedIdr: 400 }),
        entri({ aiFeature: "Draft catatan", costIdr: 700, estimatedIdr: 900 }),
      ],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.panggilan).toBe(2);
    expect(hasil.biayaIdr).toBe(1200);
    expect(hasil.perkiraanIdr).toBe(1300);
    // Positif = perkiraan di modal lebih mahal daripada tagihan nyata.
    expect(hasil.selisihIdr).toBe(100);
    expect(hasil.perFitur).toHaveLength(1);
    expect(hasil.perFitur[0]).toMatchObject({
      fitur: "Draft catatan", panggilan: 2, biayaIdr: 1200, perkiraanIdr: 1300, selisihIdr: 100,
    });
  });

  it("mengurutkan fitur menurut biaya menurun, lalu nama menaik bila nilainya sama", () => {
    const hasil = ringkasAiSpend({
      entries: [
        entri({ aiFeature: "Poles pesan WA", costIdr: 100 }),
        entri({ aiFeature: "Narasi sesi", costIdr: 900 }),
        entri({ aiFeature: "Analisis murid", costIdr: 400 }),
        entri({ aiFeature: "Catatan belajar", costIdr: 400 }),
      ],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.perFitur.map((b) => b.fitur)).toEqual([
      "Narasi sesi", "Analisis murid", "Catatan belajar", "Poles pesan WA",
    ]);
  });

  it("memberi label sendiri untuk entri lama tanpa aiFeature", () => {
    const hasil = ringkasAiSpend({
      entries: [entri({ costIdr: 250 })],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.perFitur[0].fitur).toBe(FITUR_TANPA_LABEL);
  });

  it("entri tanpa estimatedIdr tetap dihitung biayanya, dan selisihnya negatif", () => {
    const hasil = ringkasAiSpend({
      entries: [entri({ aiFeature: "Narasi sesi", costIdr: 300 })],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.biayaIdr).toBe(300);
    expect(hasil.perkiraanIdr).toBe(0);
    expect(hasil.selisihIdr).toBe(-300);
  });

  it("memakai estimatedIdr sebagai biaya bila costIdr tidak ada (aturan biayaEntri)", () => {
    const hasil = ringkasAiSpend({
      entries: [entri({ aiFeature: "Narasi sesi", estimatedIdr: 275 })],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.biayaIdr).toBe(275);
  });

  it("hanya menghitung entri pada bulan yang diminta", () => {
    const hasil = ringkasAiSpend({
      entries: [
        entri({ aiFeature: "Narasi sesi", costIdr: 500 }),
        entri({ aiFeature: "Narasi sesi", costIdr: 5000, timestamp: "2026-11-30T03:00:00.000Z" }),
      ],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.panggilan).toBe(1);
    expect(hasil.biayaIdr).toBe(500);
  });

  it("mengabaikan baris audit yang bukan panggilan AI", () => {
    const hasil = ringkasAiSpend({
      entries: [entri({ action: "session.update", costIdr: 9999 })],
      bulan: BULAN,
      hariBerjalan: 10,
    });
    expect(hasil.biayaIdr).toBe(0);
  });
});

describe("ringkasAiSpend — batas B4", () => {
  const duaEntri = [
    entri({ aiFeature: "Narasi sesi", costIdr: 700 }),
    entri({ aiFeature: "Narasi sesi", costIdr: 500 }),
  ];

  it("batas kosong, nol, atau negatif berarti tanpa batas", () => {
    for (const batas of [undefined, 0, -1000, Number.NaN]) {
      const hasil = ringkasAiSpend({ entries: duaEntri, bulan: BULAN, batasIdr: batas, hariBerjalan: 10 });
      expect(hasil.status, `batas ${String(batas)}`).toBe("tanpa-batas");
      expect(hasil.sisaIdr).toBeUndefined();
    }
  });

  it("status aman selama batas belum tersentuh", () => {
    const hasil = ringkasAiSpend({ entries: duaEntri, bulan: BULAN, batasIdr: 5000, hariBerjalan: 10 });
    expect(hasil.status).toBe("aman");
    expect(hasil.batasIdr).toBe(5000);
    expect(hasil.sisaIdr).toBe(3800);
  });

  it("status terlampaui tepat saat biaya menyentuh batas, dan sisa tidak negatif", () => {
    const pas = ringkasAiSpend({ entries: duaEntri, bulan: BULAN, batasIdr: 1200, hariBerjalan: 10 });
    expect(pas.status).toBe("terlampaui");
    expect(pas.sisaIdr).toBe(0);

    const lewat = ringkasAiSpend({ entries: duaEntri, bulan: BULAN, batasIdr: 500, hariBerjalan: 10 });
    expect(lewat.status).toBe("terlampaui");
    expect(lewat.sisaIdr).toBe(0);
  });
});

describe("ringkasAiSpend — laju dan proyeksi", () => {
  const entries = [entri({ aiFeature: "Narasi sesi", costIdr: 1000 })];

  it("tidak menghitung laju sebelum hari minimum terlewati", () => {
    const hasil = ringkasAiSpend({
      entries, bulan: BULAN, hariBerjalan: HARI_MINIM_PROYEKSI - 1,
    });
    expect(hasil.lajuHarianIdr).toBeUndefined();
    expect(hasil.proyeksiAkhirBulanIdr).toBeUndefined();
  });

  it("menghitung laju dan proyeksi akhir bulan dari hari berjalan", () => {
    const hasil = ringkasAiSpend({ entries, bulan: BULAN, hariBerjalan: 10 });
    // Rp1.000 / 10 hari = Rp100 per hari; Desember 31 hari.
    expect(hasil.lajuHarianIdr).toBeCloseTo(100, 5);
    expect(hasil.proyeksiAkhirBulanIdr).toBeCloseTo(3100, 5);
  });
});

describe("ringkasAiSpend — sejalan dengan gerbang batas", () => {
  it("total biaya sama dengan terpakaiIdr dari hitungPemakaian", () => {
    const entries = [
      entri({ aiFeature: "Narasi sesi", costIdr: 700 }),
      entri({ aiFeature: "Poles pesan WA", costIdr: 300 }),
      // 2026-11-30T17:30Z = 1 Desember 00.30 WIB: terhitung Desember oleh
      // kedua fungsi, karena keduanya memakai batas bulan WIB yang sama.
      entri({ aiFeature: "Narasi sesi", costIdr: 5000, timestamp: "2026-11-30T17:30:00.000Z" }),
    ];
    const panel = ringkasAiSpend({ entries, bulan: BULAN, hariBerjalan: 10 });
    const gerbang = hitungPemakaian(entries, undefined, BULAN);
    expect(panel.biayaIdr).toBe(gerbang.terpakaiIdr);
    expect(panel.panggilan).toBe(gerbang.jumlahPanggilan);
    expect(panel.biayaIdr).toBe(6000);
  });
});

describe("jumlahHariBulan", () => {
  it("mengenali bulan panjang, pendek, dan tahun kabisat", () => {
    expect(jumlahHariBulan("2026-12")).toBe(31);
    expect(jumlahHariBulan("2026-04")).toBe(30);
    expect(jumlahHariBulan("2028-02")).toBe(29);
    expect(jumlahHariBulan("2027-02")).toBe(28);
  });

  it("mengembalikan nol untuk bentuk yang tidak sah", () => {
    expect(jumlahHariBulan("2026-13")).toBe(0);
    expect(jumlahHariBulan("2026-1")).toBe(0);
    expect(jumlahHariBulan("")).toBe(0);
  });
});
