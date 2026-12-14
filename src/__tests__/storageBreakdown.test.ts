import { describe, expect, it } from "vitest";
import type { CaptureDraft, Session, Settings, Student } from "../db/types";
import storageBreakdownSrc from "../lib/storageBreakdown.ts?raw";
import {
  AMBANG_BACKUP_HARIAN,
  AMBANG_BACKUP_STALE_HARIAN,
  AMBANG_PENYIMPANAN_PENUH,
  LABEL_JENIS,
  URUTAN_JENIS,
  gabungHasil,
  ringkasPenyimpanan,
  ukurBarisTabel,
  type HasilUkurTabel,
  type JenisBlob,
} from "../lib/storageBreakdown";

/**
 * Tes item B (`docs/kerja/RENCANA-COCKPIT.md`).
 *
 * Yang dijaga: angka panel penyimpanan tidak boleh punya arti sendiri. Setiap
 * tes menuntut modul murni ini menuruti aturan yang sudah berlaku di tempat
 * lain — byte foto dari `Blob.size`, persen dari `storageStatus()`, umur backup
 * dari `backupAge()` — dan menuntut ambang 7/14 hari tidak bergeser diam-diam
 * dari `App.tsx`.
 *
 * Batas: tes ini tidak menyentuh `navigator.storage`, tidak membaca jam mesin,
 * dan tidak memakai `fake-indexeddb`. Semua masukannya eksplisit.
 */

const SEKARANG = new Date("2026-12-14T08:00:00+07:00");

/** Sesi dengan bentuk yang sah; hanya field yang diuji yang diisi berbeda. */
function sesi(over: Partial<Session> = {}): Session {
  return {
    id: "s-" + Math.random().toString(36).slice(2, 8),
    studentId: "m-1",
    date: "2026-12-01",
    durationHours: 1.5,
    subjects: ["Mathematics AA"],
    shortNote: "Latihan integral.",
    status: "DONE",
    rateSnapshot: 200_000,
    cost: 300_000,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...over,
  };
}

function murid(over: Partial<Student> = {}): Student {
  return {
    id: "m-1",
    name: "Murid Contoh",
    level: "SMA",
    subjects: ["Mathematics AA"],
    parentContact: { name: "Ortu", phone: "0812" },
    hourlyRate: 200_000,
    active: true,
    enrolledAt: "2026-01-01",
    ...over,
  };
}

function draf(over: Partial<CaptureDraft> = {}): CaptureDraft {
  return {
    draftId: "d-1",
    formatVersion: 1,
    revision: 1,
    updatedAt: "2026-12-01T10:00:00.000Z",
    scopeKey: "m-1",
    phase: "editing",
    form: {
      step: 5, date: "2026-12-01", durationHours: 1.5, subjects: ["Mathematics AA"],
      topic: "", topicSearch: "", shortNote: "", needsWork: "", predictedGrade: "",
      engagementFlags: {},
      behaviorTags: [], situasiNote: "",
    },
    ...over,
  };
}

function blobs(sizeBytes: number): Blob {
  return new Blob([new Uint8Array(sizeBytes)]);
}

function kosongTabel(): HasilUkurTabel {
  return { baris: 0, byteTeks: 0, byteBlob: { "foto-sesi": 0, "foto-murid": 0, "tanda-tangan": 0 }, jumlahBlob: { "foto-sesi": 0, "foto-murid": 0, "tanda-tangan": 0 } };
}

type TabelSebagian = Partial<Omit<HasilUkurTabel, "byteBlob" | "jumlahBlob">> & {
  byteBlob?: Partial<Record<JenisBlob, number>>;
  jumlahBlob?: Partial<Record<JenisBlob, number>>;
};

function tabel(over: TabelSebagian = {}): HasilUkurTabel {
  const dasar = kosongTabel();
  return {
    ...dasar,
    ...over,
    byteBlob: { ...dasar.byteBlob, ...(over.byteBlob ?? {}) },
    jumlahBlob: { ...dasar.jumlahBlob, ...(over.jumlahBlob ?? {}) },
  };
}

describe("ukurBarisTabel — byte teks dan byte Blob dipisah", () => {
  it("isi Blob tidak ikut dihitung sebagai teks", () => {
    const kecil = ukurBarisTabel([sesi({ photo: blobs(1_000) })], (s) => [{ jenis: "foto-sesi", blob: s.photo }]);
    const besar = ukurBarisTabel([sesi({ photo: blobs(50_000) })], (s) => [{ jenis: "foto-sesi", blob: s.photo }]);

    expect(kecil.byteTeks).toBe(besar.byteTeks);
    expect(kecil.byteBlob["foto-sesi"]).toBe(1_000);
    expect(besar.byteBlob["foto-sesi"]).toBe(50_000);
    // Tidak ada `"photo":{}` yang tertinggal di JSON — kuncinya dibuang utuh.
    expect(kecil.byteTeks).toBe(JSON.stringify(sesi()).length);
  });

  it("menghitung Blob bersarang (foto draf) lewat pengambil yang sama", () => {
    const hasil = ukurBarisTabel(
      [draf({ form: { ...draf().form, photo: blobs(7_000), signature: blobs(300) } })],
      (d) => [
        { jenis: "foto-sesi", blob: d.form?.photo },
        { jenis: "tanda-tangan", blob: d.form?.signature },
      ],
    );
    expect(hasil.byteBlob["foto-sesi"]).toBe(7_000);
    expect(hasil.byteBlob["tanda-tangan"]).toBe(300);
    expect(hasil.jumlahBlob["foto-sesi"]).toBe(1);
    expect(hasil.jumlahBlob["tanda-tangan"]).toBe(1);
  });

  it("menghitung jumlah baris dan melewati baris tanpa Blob", () => {
    const hasil = ukurBarisTabel(
      [sesi({ photo: blobs(10) }), sesi(), sesi({ signature: blobs(20) })],
      (s) => [{ jenis: "foto-sesi", blob: s.photo }, { jenis: "tanda-tangan", blob: s.signature }],
    );
    expect(hasil.baris).toBe(3);
    expect(hasil.jumlahBlob["foto-sesi"]).toBe(1);
    expect(hasil.jumlahBlob["tanda-tangan"]).toBe(1);
    expect(hasil.byteBlob["foto-murid"]).toBe(0);
  });

  it("tabel kosong menghasilkan nol, bukan NaN", () => {
    expect(ukurBarisTabel([])).toEqual(kosongTabel());
    expect(ukurBarisTabel([], () => [])).toEqual(kosongTabel());
  });
});

describe("gabungHasil — satu total dari beberapa tabel", () => {
  it("menjumlahkan baris, teks, dan Blob per jenis", () => {
    const gabung = gabungHasil([
      tabel({ baris: 10, byteTeks: 5_000, byteBlob: { "foto-sesi": 100_000 }, jumlahBlob: { "foto-sesi": 2 } }),
      tabel({ baris: 3, byteTeks: 700, byteBlob: { "foto-murid": 40_000, "tanda-tangan": 500 }, jumlahBlob: { "foto-murid": 1, "tanda-tangan": 1 } }),
      kosongTabel(),
    ]);
    expect(gabung.baris).toBe(13);
    expect(gabung.byteTeks).toBe(5_700);
    expect(gabung.byteBlob).toEqual({ "foto-sesi": 100_000, "foto-murid": 40_000, "tanda-tangan": 500 });
    expect(gabung.jumlahBlob).toEqual({ "foto-sesi": 2, "foto-murid": 1, "tanda-tangan": 1 });
  });
});

describe("ringkasPenyimpanan — komposisi", () => {
  const isi = [
    tabel({ baris: 1_000, byteTeks: 2_000_000, byteBlob: { "foto-sesi": 30_000_000 }, jumlahBlob: { "foto-sesi": 300 } }),
    tabel({ baris: 24, byteTeks: 30_000, byteBlob: { "foto-murid": 500_000 }, jumlahBlob: { "foto-murid": 24 } }),
    tabel({ baris: 40, byteTeks: 4_000, byteBlob: { "tanda-tangan": 100_000 }, jumlahBlob: { "tanda-tangan": 40 } }),
  ];

  it("menampilkan empat jenis dalam urutan tetap dengan label yang sama", () => {
    const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: 40_000_000, kuotaByte: 2_000_000_000, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
    expect(hasil.kategori.map((k) => k.jenis)).toEqual([...URUTAN_JENIS]);
    expect(hasil.kategori.map((k) => k.label)).toEqual(URUTAN_JENIS.map((j) => LABEL_JENIS[j]));
  });

  it("menjumlahkan tiap jenis dari sumbernya masing-masing", () => {
    const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: 40_000_000, kuotaByte: 2_000_000_000, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
    const per = Object.fromEntries(hasil.kategori.map((k) => [k.jenis, k]));
    expect(per["foto-sesi"].byte).toBe(30_000_000);
    expect(per["foto-sesi"].jumlah).toBe(300);
    expect(per["foto-murid"].byte).toBe(500_000);
    expect(per["tanda-tangan"].byte).toBe(100_000);
    expect(per["baris-data"].byte).toBe(2_034_000);
    expect(per["baris-data"].jumlah).toBe(1_064);
    // Atribusi = jumlah seluruh jenis, tanpa angka yang disimpan dua kali.
    expect(hasil.atribusiByte).toBe(30_000_000 + 500_000 + 100_000 + 2_034_000);
  });

  it("menghitung selisih terhadap total peramban, dan sisanya masuk 'lainnya'", () => {
    const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: 40_000_000, kuotaByte: 2_000_000_000, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
    expect(hasil.selisihByte).toBe(40_000_000 - hasil.atribusiByte);
    expect(hasil.lainnyaByte).toBe(hasil.selisihByte);
    expect(hasil.dasarSegmenByte).toBe(40_000_000);
    expect(hasil.pct).toBe(2);
  });

  it("peramban yang melaporkan lebih kecil TIDAK membuat lebar bar negatif", () => {
    const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: 1_000, kuotaByte: 2_000_000_000, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
    expect(hasil.selisihByte).toBeLessThan(0);
    expect(hasil.lainnyaByte).toBe(0);
    expect(hasil.dasarSegmenByte).toBe(hasil.atribusiByte);
  });

  it("tanpa perkiraan peramban, atribusi tetap dihitung dan pct null", () => {
    const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: null, kuotaByte: null, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
    expect(hasil.pct).toBeNull();
    expect(hasil.selisihByte).toBeNull();
    expect(hasil.dasarSegmenByte).toBe(hasil.atribusiByte);
    expect(hasil.lainnyaByte).toBe(0);
  });

  it("kuota nol atau negatif tidak pernah menjadi persen", () => {
    for (const kuota of [0, -5, Number.NaN]) {
      const hasil = ringkasPenyimpanan({ tabel: isi, terpakaiByte: 1_000, kuotaByte: kuota, now: SEKARANG, lastBackupAt: "2026-12-13T08:00:00+07:00" });
      expect(hasil.pct, `kuota ${String(kuota)}`).toBeNull();
    }
  });
});

describe("ringkasPenyimpanan — umur backup dan ambang 7/14 hari", () => {
  function umur(hari: number | null) {
    const lastBackupAt = hari === null
      ? null
      : new Date(SEKARANG.getTime() - hari * 86_400_000).toISOString();
    return ringkasPenyimpanan({ tabel: [kosongTabel()], terpakaiByte: 10, kuotaByte: 1_000, now: SEKARANG, lastBackupAt });
  }

  it("ambangnya sama dengan yang dipakai App.tsx dan storageGuard", () => {
    expect(AMBANG_BACKUP_HARIAN).toBe(7);
    expect(AMBANG_BACKUP_STALE_HARIAN).toBe(14);
    expect(AMBANG_PENYIMPANAN_PENUH).toBe(0.9);
  });

  it("membagi nada pada batas 7 dan 14 hari", () => {
    expect(umur(0).backup.nada).toBe("ok");
    expect(umur(6).backup.nada).toBe("ok");
    expect(umur(7).backup.nada).toBe("warn");
    expect(umur(13).backup.nada).toBe("warn");
    expect(umur(14).backup.nada).toBe("danger");
    expect(umur(90).backup.nada).toBe("danger");
  });

  it("belum pernah backup: nada danger dan umurnya null", () => {
    const hasil = umur(null);
    expect(hasil.backup.hari).toBeNull();
    expect(hasil.backup.nada).toBe("danger");
    expect(hasil.backup.teks).toBe("Belum pernah backup");
  });

  it("memakai waktu backup Drive bila lebih baru (aturan backupAge)", () => {
    const hasil = ringkasPenyimpanan({
      tabel: [kosongTabel()], terpakaiByte: 10, kuotaByte: 1_000, now: SEKARANG,
      lastBackupAt: new Date(SEKARANG.getTime() - 40 * 86_400_000).toISOString(),
      driveBackupAt: new Date(SEKARANG.getTime() - 2 * 86_400_000).toISOString(),
    });
    expect(hasil.backup.hari).toBe(2);
    expect(hasil.backup.nada).toBe("ok");
  });
});

describe("ringkasPenyimpanan — satu kalimat putusan", () => {
  const isi = [tabel({ baris: 10, byteTeks: 10_000 })];

  function putusan(input: { used: number | null; quota: number | null; hari: number | null }) {
    return ringkasPenyimpanan({
      tabel: isi,
      terpakaiByte: input.used,
      kuotaByte: input.quota,
      now: SEKARANG,
      lastBackupAt: input.hari === null ? null : new Date(SEKARANG.getTime() - input.hari * 86_400_000).toISOString(),
    }).putusan;
  }

  it("penyimpanan hampir penuh didahulukan atas urusan backup", () => {
    const hasil = putusan({ used: 950, quota: 1_000, hari: 1 });
    expect(hasil.nada).toBe("danger");
    expect(hasil.teks).toContain("hampir penuh");
    expect(hasil.teks).toContain("95%");
    expect(hasil.teks).not.toContain("backup masih baru");
  });

  it("belum pernah backup: menyebut bahwa data hanya ada di perangkat ini", () => {
    const hasil = putusan({ used: 10, quota: 1_000, hari: null });
    expect(hasil.nada).toBe("danger");
    expect(hasil.teks).toContain("Belum pernah backup");
    expect(hasil.teks).toContain("perangkat ini");
  });

  it("lewat 14 hari menyebut ambangnya, lewat 7 hari menyebut siklus mingguan", () => {
    expect(putusan({ used: 10, quota: 1_000, hari: 14 }).teks).toContain("ambang 14 hari");
    expect(putusan({ used: 10, quota: 1_000, hari: 21 }).teks).toContain("ambang 14 hari");
    const mingguan = putusan({ used: 10, quota: 1_000, hari: 7 });
    expect(mingguan.nada).toBe("warn");
    expect(mingguan.teks).toContain("backup mingguan");
  });

  it("aman hanya bila penyimpanan terbaca DAN backup masih baru", () => {
    const hasil = putusan({ used: 100, quota: 1_000, hari: 3 });
    expect(hasil.nada).toBe("ok");
    expect(hasil.teks).toContain("10%");
  });

  it("tanpa perkiraan peramban, putusannya tidak mengaku 'aman'", () => {
    const hasil = putusan({ used: null, quota: null, hari: 3 });
    expect(hasil.nada).toBe("info");
    expect(hasil.teks).toContain("tidak tersedia");
  });

  it("putusan selalu satu kalimat (satu titik di akhir)", () => {
    for (const kasus of [
      { used: 950, quota: 1_000, hari: 1 },
      { used: 10, quota: 1_000, hari: null },
      { used: 10, quota: 1_000, hari: 14 },
      { used: 10, quota: 1_000, hari: 7 },
      { used: 10, quota: 1_000, hari: 1 },
      { used: null, quota: null, hari: 1 },
    ]) {
      const teks = putusan(kasus).teks;
      expect(teks.endsWith("."), teks).toBe(true);
      expect(teks.slice(0, -1).includes("."), teks).toBe(false);
    }
  });
});

describe("ringkasPenyimpanan — kesetiaan tipe data", () => {
  it("menerima murid dan pengaturan tanpa Blob tanpa mengubah arti angka", () => {
    const students = [murid(), murid({ id: "m-2", name: "Murid Dua" })];
    const settings: Settings = {
      id: "app",
      tutorProfile: { name: "Tutor", phone: "0812" },
      defaultRate: 200_000,
      paymentInfo: "",
      subjects: ["Mathematics AA"],
      ai: { enabled: false, model: "deepseek-chat" },
      templatePref: {},
      lastBackupAt: new Date(SEKARANG.getTime() - 86_400_000).toISOString(),
    };
    const hasilUkur = [
      ukurBarisTabel(students, (s) => [{ jenis: "foto-murid", blob: s.photo }]),
      ukurBarisTabel([settings], (s) => [{ jenis: "tanda-tangan", blob: s.logo }]),
    ];
    const hasil = ringkasPenyimpanan({
      tabel: hasilUkur,
      terpakaiByte: 100_000,
      kuotaByte: 1_000_000,
      now: SEKARANG,
      // Stempel backup diberikan oleh pembungkus `ukurPenyimpanan()` yang membaca
      // baris `settings`; fungsi murni ini menerimanya eksplisit.
      lastBackupAt: settings.lastBackupAt,
    });
    expect(hasil.kategori.find((k) => k.jenis === "foto-murid")?.jumlah).toBe(0);
    expect(hasil.kategori.find((k) => k.jenis === "tanda-tangan")?.jumlah).toBe(0);
    expect(hasil.backup.hari).toBe(1);
    expect(hasil.atribusiByte).toBeGreaterThan(0);
  });
});

describe("penjaga sumber — panel penyimpanan hanya membaca", () => {
  /**
   * Sifat yang dijaga item B: *"tidak ada berkas yang dihapus atau dipadatkan
   * oleh panel ini"*. Sifat itu tidak bisa dibuktikan dari keluaran fungsi
   * murni, jadi sumbernya dibaca langsung — pola yang sama dengan
   * `nativeDialogs.test.ts` dan `moneyGate.test.ts` di repo ini.
   *
   * Daftar polanya sengaja sempit: yang dilarang adalah **tulisan ke basis
   * data**. Membaca (`toArray`) dan mengimpor tipe tetap boleh. Nama fungsi
   * perawatan foto **tidak** ikut dicari: berkas ini menyebutnya di komentar
   * sebagai sumber angka, dan penjaga yang menghukum penyebutan di dokumentasi
   * adalah penjaga palsu.
   */
  /** Buang komentar supaya dokumentasi yang menyebut pola tidak dihitung. */
  function tanpaKomentar(src: string): string {
    return src
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  }

  it("tidak memuat tulisan atau penghapusan ke basis data", () => {
    const sumber = tanpaKomentar(storageBreakdownSrc);
    const terlarang = [
      ".delete(", ".put(", ".add(", ".update(", ".clear(", "bulkDelete", "bulkPut", "transaction(",
    ];
    for (const pola of terlarang) {
      expect(sumber.includes(pola), `storageBreakdown.ts memuat "${pola}"`).toBe(false);
    }
    // Bukti positif: pembacaan memang ada, supaya penjaga tidak lolos hanya
    // karena berkasnya kosong atau salah path.
    expect(sumber).toContain("toArray()");
  });
});
