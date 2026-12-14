/**
 * Ringkasan belanja AI untuk panel cockpit di Pengaturan → AI (item A
 * `docs/kerja/RENCANA-COCKPIT.md`).
 *
 * **Kenapa berkas baru, bukan menambah ke `aiUsage.ts`.** `aiUsage.ts` menjawab
 * "berapa yang sudah dibelanjakan bulan ini dan apakah batasnya terlampaui";
 * angka itu dipakai gerbang tombol AI, jadi ia tidak boleh berubah bentuk.
 * Berkas ini hanya **membaca** sumber yang sama (`dB.auditLog`, `action:
 * "ai.call"`) dan memecahnya untuk tampilan. Tidak ada perhitungan tarif di
 * sini: biaya per entri tetap `biayaEntri()` supaya panel dan gerbang tidak
 * pernah berbeda angka.
 *
 * **Bulan dipilih dengan fungsi yang sama dengan gerbang.** `bulanWIBdari()`
 * dari `aiUsage` dipakai di sini, bukan potongan tujuh karakter pertama, supaya
 * panel dan batas B4 tidak pernah memilih entri yang berbeda pada panggilan
 * 00.00–07.00 WIB tanggal 1 (diperbaiki 2026-12-14, keputusan pemilik item A).
 */
import type { AuditEntry } from "../db/types";
import { biayaEntri, bulanBerjalan, bulanWIBdari, bulanDari } from "./aiUsage";
import { todayWIB } from "./format";

/**
 * Hari minimum sebelum laju harian dihitung. Di bawah ini satu panggilan
 * mahal pada tanggal 1 akan tampak seperti "akhir bulan Rp20 juta" — angka
 * itu bukan perkiraan, itu kebisingan. Batas ini **tampilan**, bukan kebijakan
 * belanja: ia tidak pernah memblokir apa pun.
 */
export const HARI_MINIM_PROYEKSI = 3;

/** Label untuk entri lama yang tidak punya `aiFeature`. */
export const FITUR_TANPA_LABEL = "Tanpa label";

/** Status terhadap batas bulanan. Artinya sama dengan `PemakaianAiBulan`. */
export type StatusBatasAi = "tanpa-batas" | "aman" | "terlampaui";

export interface RingkasFiturAi {
  /** Nama fitur dari `aiFeature`, atau {@link FITUR_TANPA_LABEL}. */
  fitur: string;
  /** Berapa kali fitur ini dipanggil pada bulan itu. */
  panggilan: number;
  /** Jumlah biaya nyata (`costIdr`, jatuh ke `estimatedIdr`), rupiah. */
  biayaIdr: number;
  /** Jumlah perkiraan saat modal dibuka (`estimatedIdr`), rupiah. */
  perkiraanIdr: number;
  /** `perkiraanIdr - biayaIdr`. Positif berarti perkiraan lebih mahal. */
  selisihIdr: number;
}

export interface RingkasAiSpend {
  /** Bulan yang dihitung, "YYYY-MM". */
  bulan: string;
  /** Jumlah panggilan bulan itu. */
  panggilan: number;
  /** Total biaya nyata, rupiah. */
  biayaIdr: number;
  /** Total perkiraan, rupiah. */
  perkiraanIdr: number;
  /** `perkiraanIdr - biayaIdr` untuk seluruh bulan. */
  selisihIdr: number;
  /** Rincian per fitur, urut biaya terbesar lebih dulu. */
  perFitur: RingkasFiturAi[];
  /** Biaya rata-rata per hari berjalan. `undefined` bila hari terlalu sedikit. */
  lajuHarianIdr?: number;
  /** Laju harian dikali jumlah hari bulan itu. `undefined` bila laju kosong. */
  proyeksiAkhirBulanIdr?: number;
  /** Batas bulanan yang berlaku; `undefined` = tanpa batas (bawaan B4). */
  batasIdr?: number;
  /** Sisa jatah; `undefined` bila tanpa batas. Tidak pernah negatif. */
  sisaIdr?: number;
  status: StatusBatasAi;
}

/** Jumlah hari dalam bulan "YYYY-MM"; 0 bila bentuknya tidak sah. */
export function jumlahHariBulan(bulan: string): number {
  const cocok = /^(\d{4})-(\d{2})$/.exec(bulan);
  if (!cocok) return 0;
  const tahun = Number(cocok[1]);
  const nomorBulan = Number(cocok[2]);
  if (nomorBulan < 1 || nomorBulan > 12) return 0;
  // Tanggal 0 bulan berikutnya = hari terakhir bulan ini, dalam UTC supaya
  // tidak bergeser oleh zona waktu mesin.
  return new Date(Date.UTC(tahun, nomorBulan, 0)).getUTCDate();
}

/** Batas hanya berlaku bila diisi angka positif — sama dengan aturan B4. */
function batasBerlaku(batasIdr: number | undefined): number | undefined {
  if (typeof batasIdr !== "number" || !Number.isFinite(batasIdr) || batasIdr <= 0) return undefined;
  return batasIdr;
}

/**
 * Ringkas satu bulan panggilan AI. Fungsi murni: tidak membaca jam, tidak
 * membaca basis data, sehingga bisa diuji tanpa `fake-indexeddb`.
 */
export function ringkasAiSpend(input: {
  entries: readonly AuditEntry[];
  bulan: string;
  batasIdr?: number;
  /** Hari yang sudah terlewati pada bulan itu, 1–31. */
  hariBerjalan: number;
}): RingkasAiSpend {
  const bulanIni = input.entries.filter(
    (entri) => entri.action === "ai.call" && bulanWIBdari(entri.timestamp) === input.bulan,
  );

  const perFitur = new Map<string, RingkasFiturAi>();
  for (const entri of bulanIni) {
    const kunci = entri.aiFeature ?? FITUR_TANPA_LABEL;
    const baris = perFitur.get(kunci) ?? {
      fitur: kunci, panggilan: 0, biayaIdr: 0, perkiraanIdr: 0, selisihIdr: 0,
    };
    baris.panggilan += 1;
    baris.biayaIdr += biayaEntri(entri);
    baris.perkiraanIdr += entri.estimatedIdr ?? 0;
    perFitur.set(kunci, baris);
  }

  const rincian = [...perFitur.values()]
    .map((baris) => ({ ...baris, selisihIdr: baris.perkiraanIdr - baris.biayaIdr }))
    // Urutan harus deterministik: biaya menurun, lalu nama fitur menaik, supaya
    // dua fitur bernilai sama tidak berpindah tempat antar-render.
    .sort((a, b) => (b.biayaIdr - a.biayaIdr) || a.fitur.localeCompare(b.fitur));

  const biayaIdr = rincian.reduce((jumlah, baris) => jumlah + baris.biayaIdr, 0);
  const perkiraanIdr = rincian.reduce((jumlah, baris) => jumlah + baris.perkiraanIdr, 0);
  const batasIdr = batasBerlaku(input.batasIdr);

  const hariSah = Number.isFinite(input.hariBerjalan) && input.hariBerjalan >= HARI_MINIM_PROYEKSI;
  const lajuHarianIdr = hariSah ? biayaIdr / input.hariBerjalan : undefined;
  const jumlahHari = jumlahHariBulan(input.bulan);
  const proyeksiAkhirBulanIdr =
    lajuHarianIdr !== undefined && jumlahHari > 0 ? lajuHarianIdr * jumlahHari : undefined;

  return {
    bulan: input.bulan,
    panggilan: bulanIni.length,
    biayaIdr,
    perkiraanIdr,
    selisihIdr: perkiraanIdr - biayaIdr,
    perFitur: rincian,
    lajuHarianIdr,
    proyeksiAkhirBulanIdr,
    batasIdr,
    sisaIdr: batasIdr !== undefined ? Math.max(0, batasIdr - biayaIdr) : undefined,
    status: batasIdr === undefined ? "tanpa-batas" : biayaIdr >= batasIdr ? "terlampaui" : "aman",
  };
}

/** Hari berjalan pada bulan `bulan` menurut WIB, atau 1 bila bulan lain. */
function hariBerjalanBulan(bulan: string): number {
  const hariIni = todayWIB();
  if (bulanDari(hariIni) !== bulan) return 1;
  const hari = Number(hariIni.slice(8, 10));
  return Number.isFinite(hari) && hari > 0 ? hari : 1;
}

/**
 * Pembungkus tipis: baca entri `ai.call` dari basis data, lalu serahkan ke
 * fungsi murni di atas. Dibaca lewat indeks `action` yang sudah ada (skema
 * Dexie tetap v16) — tidak ada tabel baru.
 */
export async function ringkasAiSpendBulanIni(batasIdr?: number): Promise<RingkasAiSpend> {
  const { db } = await import("../db/db");
  const bulan = bulanBerjalan();
  const entries = await db.auditLog.where("action").equals("ai.call").toArray();
  return ringkasAiSpend({ entries, bulan, batasIdr, hariBerjalan: hariBerjalanBulan(bulan) });
}
