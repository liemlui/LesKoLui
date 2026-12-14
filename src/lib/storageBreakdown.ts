/**
 * Cockpit penyimpanan (item B `docs/kerja/RENCANA-COCKPIT.md`).
 *
 * **Kenapa berkas baru, bukan menambah ke `StorageUsage.tsx`.** Layar itu hanya
 * tahu satu angka: `navigator.storage.estimate()` — total pemakaian perangkat.
 * Angka itu tidak bisa memberi tahu apa yang memakan ruang, dan tidak bisa
 * memberi tahu kapan backup terakhir dibuat. Berkas ini memecah pemakaian
 * menjadi jenis yang bisa ditindaklanjuti (foto sesi · foto murid · tanda
 * tangan & logo · baris data) dan menambahkan umur backup, lalu menyusun satu
 * kalimat putusan.
 *
 * **Satu sumber angka.** Byte foto diambil dari `Blob.size` — angka yang sama
 * dengan yang dipakai `shrinkSessionPhotosBefore()` saat menghitung ruang yang
 * dihemat, dan dengan yang dipakai backup. Byte teks diambil dari panjang JSON
 * baris **tanpa** isi Blob, karena isi Blob sudah dihitung terpisah. Umur backup
 * diambil dari `backupAge()` di `settingsStatus.ts` — bukan dihitung ulang di
 * sini — sehingga layar ini dan baris status di atas judul Pengaturan tidak
 * pernah berbeda pendapat soal "berapa hari".
 *
 * **Yang sengaja TIDAK dilakukan.** Modul ini tidak menulis, tidak menghapus,
 * dan tidak memadatkan apa pun. Ia hanya membaca. Itu syarat item B: panel
 * kuota yang bisa menghapus data adalah pintu bencana, bukan cockpit.
 *
 * **Batas yang jujur.** `navigator.storage.estimate()` hanya dipakai untuk
 * total dan kuota, **bukan** untuk atribusi: peramban tidak memberi rincian per
 * tabel. Karena itu rincian di sini adalah perkiraan dari isi aplikasi, dan
 * selisihnya terhadap total peramban (cache PWA, overhead IndexedDB, pembulatan)
 * disebut di layar, bukan disembunyikan. Panjang JSON dihitung per karakter,
 * yang **tidak melebihkan** ukuran sebenarnya (IndexedDB menyimpan teks sebagai
 * UTF-16), sehingga jumlah rincian tidak pernah melampaui total peramban hanya
 * karena cara mengukurnya.
 */

import type { CaptureDraft, Session, Settings, Student } from "../db/types";
import { backupAge, storageStatus } from "./settingsStatus";

/** Jenis yang punya isi biner. */
export type JenisBlob = "foto-sesi" | "foto-murid" | "tanda-tangan";

/** Seluruh jenis yang ditampilkan di panel. */
export type JenisPenyimpanan = JenisBlob | "baris-data";

/** Label yang tampil di layar; satu tempat untuk bar, daftar, dan aria-label. */
export const LABEL_JENIS: Record<JenisPenyimpanan, string> = {
  "foto-sesi": "Foto sesi",
  "foto-murid": "Foto murid",
  "tanda-tangan": "Tanda tangan & logo",
  "baris-data": "Baris data",
};

/** Urutan tampil tetap: dari yang biasanya paling besar ke yang teks. */
export const URUTAN_JENIS: readonly JenisPenyimpanan[] = [
  "foto-sesi", "foto-murid", "tanda-tangan", "baris-data",
];

/**
 * Ambang umur backup. **Nilainya sama dengan `App.tsx`** —
 * `AUTO_BACKUP_INTERVAL_DAYS = 7` (pengingat mingguan) dan
 * `STALE_BACKUP_DAYS = 14` (peringatan keras). Konstanta itu tidak diekspor dari
 * `App.tsx` karena mengimpornya ke `lib/` akan menarik seluruh layar aplikasi
 * masuk ke modul murni. Tes `storageBreakdown.test.ts` mengunci angka 7 dan 14
 * supaya perubahan di salah satu tempat tidak lewat tanpa jejak.
 */
export const AMBANG_BACKUP_HARIAN = 7;
export const AMBANG_BACKUP_STALE_HARIAN = 14;

/**
 * Batas "penyimpanan hampir penuh" — sama dengan `isStorageNearFull()` di
 * `storageGuard.ts` dan `storageStatus()` di `settingsStatus.ts` (persen ≥ 90).
 */
export const AMBANG_PENYIMPANAN_PENUH = 0.9;

/** Satu Blob yang ditemukan pada sebuah baris, beserta jenisnya. */
export interface BlobBaris {
  jenis: JenisBlob;
  blob?: Blob;
}

/** Cara mengambil Blob dari satu baris. Tabel tanpa Blob tidak perlu ini. */
export type PengambilBlob<T> = (baris: T) => readonly BlobBaris[];

/** Hasil ukur satu tabel (atau gabungan beberapa tabel lewat `gabungHasil`). */
export interface HasilUkurTabel {
  /** Jumlah baris. */
  baris: number;
  /** Byte JSON baris setelah seluruh Blob dibuang. */
  byteTeks: number;
  /** Byte Blob per jenis. */
  byteBlob: Record<JenisBlob, number>;
  /** Jumlah Blob per jenis. */
  jumlahBlob: Record<JenisBlob, number>;
}

function nolBlob(): Record<JenisBlob, number> {
  return { "foto-sesi": 0, "foto-murid": 0, "tanda-tangan": 0 };
}

/**
 * Panjang JSON satu baris, dengan Blob dibuang.
 *
 * Blob tidak boleh ikut di `JSON.stringify` karena yang tersimpan hanyalah `{}`
 * — dua karakter yang bukan isi fotonya — dan ukuran isinya sudah dihitung dari
 * `Blob.size`. Membuangnya juga membuat angka ini tidak bergantung pada apakah
 * lingkungan tes punya `Blob` sama sekali.
 *
 * Satu karakter dihitung satu byte. Itu **konservatif** (IndexedDB menyimpan
 * teks sebagai UTF-16, dua byte per karakter ASCII), jadi jumlah seluruh jenis
 * tidak akan melebihi total peramban hanya karena cara mengukur ini.
 */
function hitungByteTeks(baris: unknown): number {
  const json = JSON.stringify(baris, (_kunci, nilai) =>
    typeof Blob !== "undefined" && nilai instanceof Blob ? undefined : nilai,
  );
  return typeof json === "string" ? json.length : 0;
}

/** Ukur satu tabel: byte teks seluruh baris + byte Blob menurut jenisnya. */
export function ukurBarisTabel<T>(
  rows: readonly T[],
  ambilBlob?: PengambilBlob<T>,
): HasilUkurTabel {
  const byteBlob = nolBlob();
  const jumlahBlob = nolBlob();
  let byteTeks = 0;

  for (const baris of rows) {
    byteTeks += hitungByteTeks(baris);
    if (!ambilBlob) continue;
    for (const { jenis, blob } of ambilBlob(baris)) {
      if (!blob) continue;
      byteBlob[jenis] += blob.size;
      jumlahBlob[jenis] += 1;
    }
  }

  return { baris: rows.length, byteTeks, byteBlob, jumlahBlob };
}

/** Jumlahkan beberapa hasil ukur menjadi satu. */
export function gabungHasil(hasil: readonly HasilUkurTabel[]): HasilUkurTabel {
  const total: HasilUkurTabel = {
    baris: 0, byteTeks: 0, byteBlob: nolBlob(), jumlahBlob: nolBlob(),
  };
  for (const satu of hasil) {
    total.baris += satu.baris;
    total.byteTeks += satu.byteTeks;
    for (const jenis of URUTAN_JENIS) {
      if (jenis === "baris-data") continue;
      total.byteBlob[jenis] += satu.byteBlob[jenis];
      total.jumlahBlob[jenis] += satu.jumlahBlob[jenis];
    }
  }
  return total;
}

function byteUntuk(jenis: JenisPenyimpanan, hasil: HasilUkurTabel): number {
  return jenis === "baris-data" ? hasil.byteTeks : hasil.byteBlob[jenis];
}

function jumlahUntuk(jenis: JenisPenyimpanan, hasil: HasilUkurTabel): number {
  return jenis === "baris-data" ? hasil.baris : hasil.jumlahBlob[jenis];
}

/** Satu baris daftar di panel. */
export interface KategoriPenyimpanan {
  jenis: JenisPenyimpanan;
  label: string;
  byte: number;
  /** Foto/logo: jumlah berkas. Baris data: jumlah baris. */
  jumlah: number;
}

/** Nada satu kalimat putusan. `info` dipakai saat peramban tidak memberi angka. */
export type NadaPenyimpanan = "ok" | "warn" | "danger" | "info";

export interface PutusanPenyimpanan {
  nada: NadaPenyimpanan;
  teks: string;
}

export interface RingkasPenyimpanan {
  /** Kategori urut tetap (lihat `URUTAN_JENIS`). */
  kategori: KategoriPenyimpanan[];
  /** Jumlah byte seluruh kategori — atribusi dari isi aplikasi. */
  atribusiByte: number;
  /** Total pemakaian peramban; `null` bila `estimate()` tidak tersedia. */
  terpakaiByte: number | null;
  /** Kuota peramban; `null` bila tidak tersedia. */
  kuotaByte: number | null;
  /** Persen terpakai 0–100; `null` bila tidak bisa dihitung. */
  pct: number | null;
  /** `terpakaiByte - atribusiByte`. Negatif berarti peramban melaporkan lebih kecil. */
  selisihByte: number | null;
  /** Dasar lebar bar tersegmen: yang lebih besar antara atribusi dan total peramban. */
  dasarSegmenByte: number;
  /** Bagian yang tidak bisa diatribusikan ke satu jenis (cache PWA, overhead, pembulatan). */
  lainnyaByte: number;
  /** Umur backup dan kalimatnya, dari `backupAge()`. */
  backup: {
    hari: number | null;
    teks: string;
    nada: NadaPenyimpanan;
  };
  /** Satu kalimat status untuk dibaca sekali lihat. */
  putusan: PutusanPenyimpanan;
}

/** Masukan `ringkasPenyimpanan`: hasil ukur + angka peramban + waktu backup. */
export interface MasukanPenyimpanan {
  /** Hasil ukur satu tabel atau gabungan beberapa tabel. */
  tabel: readonly HasilUkurTabel[];
  terpakaiByte: number | null;
  kuotaByte: number | null;
  lastBackupAt?: string | null;
  driveBackupAt?: string | null;
  now?: Date;
}

function angkaBersih(nilai: number | null | undefined): number | null {
  if (typeof nilai !== "number" || !Number.isFinite(nilai) || nilai < 0) return null;
  return nilai;
}

function nadaBackup(hari: number | null): NadaPenyimpanan {
  if (hari === null) return "danger";                       // belum pernah backup
  if (hari >= AMBANG_BACKUP_STALE_HARIAN) return "danger";  // lewat ambang keras 14 hari
  if (hari >= AMBANG_BACKUP_HARIAN) return "warn";          // lewat siklus mingguan
  return "ok";
}

/**
 * Satu kalimat putusan. Urutannya mengikat dan disengaja: penyimpanan hampir
 * penuh didahulukan karena itu satu-satunya keadaan yang bisa membuat **tulisan
 * baru gagal senyap**; backup menyusul karena risikonya kehilangan seluruh data
 * bila perangkat hilang.
 */
function buatPutusan(input: {
  pct: number | null;
  hari: number | null;
  terpakaiTersedia: boolean;
}): PutusanPenyimpanan {
  if (input.pct !== null && input.pct >= AMBANG_PENYIMPANAN_PENUH * 100) {
    return {
      nada: "danger",
      teks: `Penyimpanan hampir penuh (${input.pct}%) — ekspor backup lalu hapus foto sesi lama sebelum menulis data baru.`,
    };
  }
  if (input.hari === null) {
    return {
      nada: "danger",
      teks: "Belum pernah backup — seluruh data ini hanya ada di perangkat ini.",
    };
  }
  if (input.hari >= AMBANG_BACKUP_STALE_HARIAN) {
    return {
      nada: "warn",
      teks: `Backup terakhir ${input.hari} hari lalu — sudah lewat ambang ${AMBANG_BACKUP_STALE_HARIAN} hari.`,
    };
  }
  if (input.hari >= AMBANG_BACKUP_HARIAN) {
    return { nada: "warn", teks: `Backup terakhir ${input.hari} hari lalu — waktunya backup mingguan.` };
  }
  if (!input.terpakaiTersedia) {
    return {
      nada: "info",
      teks: "Perkiraan penyimpanan peramban tidak tersedia; rincian di bawah dihitung dari isi aplikasi.",
    };
  }
  return {
    nada: "ok",
    teks: `Aman — penyimpanan ${input.pct}% terpakai dan backup masih baru.`,
  };
}

/**
 * Ringkas pemakaian penyimpanan. Fungsi murni: tidak membaca jam, tidak membaca
 * basis data, tidak menyentuh `navigator`. Semua masukannya eksplisit sehingga
 * bisa diuji tanpa `fake-indexeddb` dan hasilnya tidak bergantung pada kapan
 * suite dijalankan.
 */
export function ringkasPenyimpanan(input: MasukanPenyimpanan): RingkasPenyimpanan {
  const gabungan = gabungHasil(input.tabel);

  const kategori = URUTAN_JENIS.map((jenis) => ({
    jenis,
    label: LABEL_JENIS[jenis],
    byte: byteUntuk(jenis, gabungan),
    jumlah: jumlahUntuk(jenis, gabungan),
  }));

  const atribusiByte = kategori.reduce((jumlah, baris) => jumlah + baris.byte, 0);
  const terpakaiByte = angkaBersih(input.terpakaiByte);
  const kuotaByte = angkaBersih(input.kuotaByte);
  // `storageStatus` dipakai ulang supaya persen di panel ini sama persis dengan
  // persen di baris status tiga baris — termasuk perlakuan kuota nol.
  const status = storageStatus({ used: terpakaiByte, quota: kuotaByte });

  const umur = backupAge(
    { lastBackupAt: input.lastBackupAt, driveBackupAt: input.driveBackupAt },
    input.now ?? new Date(),
  );

  const dasarSegmenByte = Math.max(atribusiByte, terpakaiByte ?? 0);
  const selisihByte = terpakaiByte === null ? null : terpakaiByte - atribusiByte;

  return {
    kategori,
    atribusiByte,
    terpakaiByte,
    kuotaByte,
    pct: status.pct,
    selisihByte,
    dasarSegmenByte,
    lainnyaByte: Math.max(0, dasarSegmenByte - atribusiByte),
    backup: { hari: umur.days, teks: umur.text, nada: nadaBackup(umur.days) },
    putusan: buatPutusan({ pct: status.pct, hari: umur.days, terpakaiTersedia: status.available }),
  };
}

/** Isi penyimpanan yang sudah diukur, beserta stempel backup. */
export interface IsiPenyimpanan {
  tabel: HasilUkurTabel[];
  lastBackupAt?: string;
  driveBackupAt?: string;
}

/**
 * Baca seluruh tabel lalu ukur isinya. **Hanya membaca.**
 *
 * Yang diambil dari setiap baris hanyalah **panjangnya** dan ukuran Blob-nya;
 * isi baris — termasuk PIN, pertanyaan keamanan, dan API key di `settings` —
 * tidak pernah disalin, ditampilkan, atau ditulis ke mana pun.
 *
 * `db` diimpor dinamis supaya modul ini tidak ikut menarik Dexie ke setiap tes
 * yang hanya memakai fungsi murni di atas.
 */
export async function ukurPenyimpanan(): Promise<IsiPenyimpanan> {
  const { db } = await import("../db/db");
  const [
    sessions, students, drafts, pengaturan, reports, payments, expenses,
    followUps, iaee, rapor, notes, audit,
  ] = await Promise.all([
    db.sessions.toArray(),
    db.students.toArray(),
    db.captureDrafts.toArray(),
    db.settings.toArray(),
    db.reports.toArray(),
    db.payments.toArray(),
    db.expenses.toArray(),
    db.followUps.toArray(),
    db.iaeeProjects.toArray(),
    db.raporGrades.toArray(),
    db.studyNotes.toArray(),
    db.auditLog.toArray(),
  ]);

  const fotoSesi = (s: Session): readonly BlobBaris[] => [
    { jenis: "foto-sesi", blob: s.photo },
    { jenis: "tanda-tangan", blob: s.signature },
  ];
  const fotoMurid = (s: Student): readonly BlobBaris[] => [
    { jenis: "foto-murid", blob: s.photo },
  ];
  const fotoDraf = (d: CaptureDraft): readonly BlobBaris[] => [
    { jenis: "foto-sesi", blob: d.form?.photo },
    { jenis: "tanda-tangan", blob: d.form?.signature },
  ];
  const logoTutor = (s: Settings): readonly BlobBaris[] => [
    { jenis: "tanda-tangan", blob: s.logo },
  ];

  const tabel: HasilUkurTabel[] = [
    ukurBarisTabel(sessions, fotoSesi),
    ukurBarisTabel(students, fotoMurid),
    ukurBarisTabel(drafts, fotoDraf),
    ukurBarisTabel(pengaturan, logoTutor),
    ukurBarisTabel(reports),
    ukurBarisTabel(payments),
    ukurBarisTabel(expenses),
    ukurBarisTabel(followUps),
    ukurBarisTabel(iaee),
    ukurBarisTabel(rapor),
    ukurBarisTabel(notes),
    ukurBarisTabel(audit),
  ];

  const settings = pengaturan[0];
  return {
    tabel,
    lastBackupAt: settings?.lastBackupAt,
    driveBackupAt: settings?.driveBackup?.backupAt,
  };
}
