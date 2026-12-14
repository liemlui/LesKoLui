import { useEffect, useState } from "react";
import { storageUsageState } from "../../lib/settingsPresentation";
import { storageStatus } from "../../lib/settingsStatus";
import { formatBytes } from "../../lib/recoveryPresentation";
import {
  AMBANG_BACKUP_HARIAN,
  AMBANG_BACKUP_STALE_HARIAN,
  ringkasPenyimpanan,
  ukurPenyimpanan,
  type IsiPenyimpanan,
  type JenisPenyimpanan,
  type NadaPenyimpanan,
} from "../../lib/storageBreakdown";

/**
 * Baris "Penyimpanan Lokal" di Pengaturan.
 *
 * Diekstrak dari `screens/Settings.tsx` (G3-09). Empat hal yang dijaga:
 *
 * 1. **Satu komponen, dua pemakai** (G3-09 butir 8). Bilah totalnya tetap
 *    dirender di bagian Backup dan bagian Aplikasi seperti sebelumnya; **rincian
 *    cockpit penyimpanan hanya diminta bagian Aplikasi** (`rinci`), sesuai letak
 *    yang diputuskan di `docs/kerja/RENCANA-COCKPIT.md` §1 — bukan di dua bagian
 *    sekaligus.
 * 2. **Gagal mengukur tidak menghilangkan barisnya diam-diam** (audit S-10/S-08):
 *    bila `navigator.storage.estimate()` tidak ada atau menolak, barisnya tetap
 *    muncul dengan kalimat "tidak tersedia" — bukan `null`. Aturan yang sama
 *    berlaku untuk pembacaan rincian.
 * 3. **Panel hanya membaca** (item B `docs/kerja/RENCANA-COCKPIT.md`): ia tidak
 *    menghapus foto, tidak memadatkan data, dan tidak menulis apa pun. Kalimat
 *    itu diucapkan di layar, bukan hanya di dokumen, karena panel penyimpanan
 *    yang bisa menghapus data adalah pintu bencana.
 * 4. **Satu sumber angka.** Persen dari `storageStatus()`, umur backup dari
 *    `backupAge()` lewat `ringkasPenyimpanan()`. Komponen ini tidak menghitung
 *    ulang keduanya.
 */

/** Warna segmen — urutan paletnya sama dengan `DonutChart` bawaan. */
const WARNA_JENIS: Record<JenisPenyimpanan, string> = {
  "foto-sesi": "#2563eb",
  "foto-murid": "#16a34a",
  "tanda-tangan": "#d97706",
  "baris-data": "#7c3aed",
};

/** Nada kalimat. Warnanya memakai token yang sudah ada, bukan hex baru. */
const KELAS_NADA: Record<NadaPenyimpanan, string> = {
  ok: "text-[var(--ink-strong)]",
  warn: "text-[var(--ink-warn)] font-medium",
  danger: "text-[var(--ink-danger)] font-semibold",
  info: "text-[var(--ink-muted)]",
};

/** Keterangan jumlah per jenis: foto/logo dalam berkas, teks dalam baris. */
function satuanJenis(jenis: JenisPenyimpanan, jumlah: number): string {
  if (jumlah === 0) return jenis === "baris-data" ? "belum ada baris" : "belum ada";
  const angka = jumlah.toLocaleString("id-ID");
  return jenis === "baris-data" ? `${angka} baris` : `${angka} berkas`;
}

/** Persen lebar satu segmen; dasar memakai angka yang sama dengan bar. */
function lebarSegmen(byte: number, dasar: number): number {
  if (dasar <= 0) return 0;
  return Math.max(0, Math.min(100, (byte / dasar) * 100));
}

export default function StorageUsage({
  compact = false,
  rinci = false,
}: {
  compact?: boolean;
  /** Bagian Aplikasi meminta rincian cockpit; pemakai lain cukup bilah total. */
  rinci?: boolean;
}) {
  const [info, setInfo] = useState<{ used: number; quota: number } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [isi, setIsi] = useState<IsiPenyimpanan | null>(null);
  const [gagalIsi, setGagalIsi] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.storage?.estimate) { setUnavailable(true); return; }
    navigator.storage.estimate()
      .then((e) => {
        if (cancelled) return;
        if (storageUsageState(e) === "ready") setInfo({ used: e.usage ?? 0, quota: e.quota ?? 0 });
        else setUnavailable(true);
      })
      .catch(() => { if (!cancelled) setUnavailable(true); });
    return () => { cancelled = true; };
  }, []);

  // Pindaian isi aplikasi hanya bila rincian diminta. Diukur dulu: pada dataset
  // sintetis 1.000 sesi + 6.000 baris audit, pindaian ini 58 ms (98 ms untuk
  // 3.000 sesi) di `fake-indexeddb` — jauh di bawah satu detik, sehingga panel
  // tidak perlu tombol "Ukur sekarang". Bila kelak menjadi lambat di perangkat,
  // yang tampil hanyalah kalimat "Menghitung rincian…" — layar tidak diblokir.
  useEffect(() => {
    if (!rinci) return;
    let hidup = true;
    setGagalIsi(false);
    void ukurPenyimpanan()
      .then((hasil) => { if (hidup) setIsi(hasil); })
      .catch(() => { if (hidup) setGagalIsi(true); });
    return () => { hidup = false; };
  }, [rinci]);

  const state = storageStatus({ used: info?.used, quota: info?.quota });

  // Ringkasan dihitung dari hasil pindaian + angka peramban. Fungsi murninya
  // yang memutuskan nada dan kalimat putusan, bukan komponen ini.
  const ringkas = isi
    ? ringkasPenyimpanan({
      tabel: isi.tabel,
      terpakaiByte: info?.used ?? null,
      kuotaByte: info?.quota ?? null,
      lastBackupAt: isi.lastBackupAt,
      driveBackupAt: isi.driveBackupAt,
    })
    : null;

  // Mode ringkas dipakai baris status tiga baris di bawah judul: hanya persentase.
  if (compact) {
    return (
      <span className={state.tone === "warn" ? "text-[var(--ink-warn)] font-medium" : "text-[var(--ink-muted)]"}>
        {state.text}
      </span>
    );
  }

  const ariaKomposisi = ringkas
    ? "Komposisi pemakaian: " + ringkas.kategori
      .filter((k) => k.byte > 0)
      .map((k) => `${k.label} ${formatBytes(k.byte)}`)
      .join(", ")
    : undefined;

  return (
    <div className="bg-[var(--surface)] rounded-xl p-3 space-y-2">
      <p className="text-xs font-semibold text-[var(--ink-muted)]">Penyimpanan Lokal</p>
      {info ? (
        <>
          <div className="w-full bg-[var(--bg-subtle)] rounded-full h-2">
            <div className="bg-[var(--brand-solid)] h-2 rounded-full transition-all" style={{ width: `${Math.min(state.pct ?? 0, 100)}%` }} />
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            {formatBytes(info.used)} digunakan dari {formatBytes(info.quota)} ({state.pct}%)
          </p>
        </>
      ) : unavailable ? (
        <p className="text-xs text-[var(--ink-muted)]">Perkiraan penyimpanan tidak tersedia di browser ini</p>
      ) : (
        <p className="text-xs text-[var(--ink-muted)]">Menghitung pemakaian penyimpanan...</p>
      )}

      {rinci && gagalIsi && (
        <p className="text-xs text-[var(--ink-muted)]">Rincian per jenis tidak bisa dibaca di perangkat ini.</p>
      )}

      {rinci && !gagalIsi && !ringkas && (
        <p className="text-xs text-[var(--ink-muted)]">Menghitung rincian per jenis...</p>
      )}

      {rinci && ringkas && (
        <>
          {/* Bar tersegmen: komposisi dari ruang yang TERPAKAI. Total terhadap
              kuota dibaca di bilah di atas; memakai satu dasar yang sama dengan
              daftar di bawahnya supaya angkanya tidak bertentangan. */}
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
            role="img"
            aria-label={ariaKomposisi}
          >
            {ringkas.kategori.filter((k) => k.byte > 0).map((k) => (
              <div
                key={k.jenis}
                style={{ width: `${lebarSegmen(k.byte, ringkas.dasarSegmenByte)}%`, background: WARNA_JENIS[k.jenis] }}
                title={`${k.label}: ${formatBytes(k.byte)}`}
              />
            ))}
            {ringkas.lainnyaByte > 0 && (
              <div
                style={{ width: `${lebarSegmen(ringkas.lainnyaByte, ringkas.dasarSegmenByte)}%` }}
                className="bg-[var(--surface-inverse)] opacity-30"
                title={`Cache aplikasi & pembulatan: ${formatBytes(ringkas.lainnyaByte)}`}
              />
            )}
          </div>

          <ul className="space-y-1">
            {ringkas.kategori.map((k) => (
              <li key={k.jenis} className="flex items-baseline justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-baseline gap-1.5 text-[var(--ink-muted)]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 shrink-0 rounded-sm"
                    style={{ background: WARNA_JENIS[k.jenis] }}
                  />
                  <span className="truncate">{k.label} · {satuanJenis(k.jenis, k.jumlah)}</span>
                </span>
                <span className="shrink-0 font-medium text-[var(--ink-strong)]">{formatBytes(k.byte)}</span>
              </li>
            ))}
            {ringkas.lainnyaByte > 0 && (
              <li className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[var(--ink-muted)]">Cache aplikasi &amp; pembulatan</span>
                <span className="shrink-0 font-medium text-[var(--ink-strong)]">{formatBytes(ringkas.lainnyaByte)}</span>
              </li>
            )}
          </ul>

          <p className={KELAS_NADA[ringkas.backup.nada]}>
            Backup terakhir: {ringkas.backup.teks.toLowerCase()} · ambang {AMBANG_BACKUP_HARIAN} dan{" "}
            {AMBANG_BACKUP_STALE_HARIAN} hari.
          </p>

          <p className={KELAS_NADA[ringkas.putusan.nada]} role="status" aria-live="polite">
            {ringkas.putusan.teks}
          </p>

          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            Angka per jenis dihitung dari isi aplikasi ini (ukuran foto dan panjang teks), sedangkan
            total dan kuota dari perkiraan peramban.
            {ringkas.selisihByte !== null && ringkas.selisihByte > 0 && (
              <> Selisih {formatBytes(ringkas.selisihByte)} adalah cache aplikasi (berkas PWA), overhead
                penyimpanan, dan pembulatan perkiraan peramban.</>
            )}
            {ringkas.selisihByte !== null && ringkas.selisihByte < 0 && (
              <> Perkiraan peramban {formatBytes(Math.abs(ringkas.selisihByte))} lebih kecil daripada
                jumlah rincian; angka peramban bisa tertinggal dari isi sebenarnya.</>
            )}
          </p>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            Panel ini hanya membaca. Tidak ada foto atau data yang dihapus olehnya.
          </p>
        </>
      )}

      {/* G3-07: foto murid sudah dikecilkan saat diunggah, jadi ia tidak punya
          perawatan otomatis seperti foto sesi — tetapi ia IKUT berkas backup,
          dan itu perlu dikatakan di layar tempat tutor mengurus penyimpanan. */}
      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
        Foto murid (maksimal 640 piksel) dan foto sesi ikut terhitung di sini dan ikut masuk berkas
        backup. Foto murid tidak masuk laporan PDF.
      </p>
    </div>
  );
}
