import { useEffect, useState } from "react";
import { DonutChart } from "../../components/charts";
import { formatRupiahRingkas } from "../../components/charts/grafikAngka";
import type { PemakaianAiBulan } from "../../lib/aiUsage";
import { HARI_MINIM_PROYEKSI, ringkasAiSpendBulanIni, type RingkasAiSpend } from "../../lib/aiSpend";

/**
 * Panel cockpit pemakaian AI di Pengaturan → AI (item A `docs/kerja/RENCANA-COCKPIT.md`).
 *
 * Yang dijaga di sini:
 *
 * 1. **Satu sumber angka.** Baris total memakai `pemakaian` dari `aiUsage` —
 *    angka yang sama dengan gerbang tombol AI. Panel hanya menambah rincian,
 *    bukan menghitung ulang total sendiri.
 * 2. **Batas B4 tetap bisa dibaca sebagai kalimat.** Saat terlampaui, alasan
 *    tombol AI nonaktif harus tetap tertulis, bukan hanya berwarna merah.
 * 3. **Batas riwayat lokal diucapkan di layar**, bukan hanya di dokumen:
 *    `auditLog` hilang saat reset dan tidak ikut backup (`src/lib/backup.ts`).
 * 4. **Baca gagal tidak menghilangkan panel diam-diam** — polanya sama dengan
 *    `StorageUsage`: yang gagal disebut sebagai kalimat, bukan `null`.
 */
interface Props {
  /** Batas bulanan yang sedang diketik di formulir; `undefined` = tanpa batas. */
  batasIdr?: number;
  /** Total bulan berjalan dari `aiUsage` — sumber yang sama dengan gerbang. */
  pemakaian: PemakaianAiBulan | null;
}

function rp(nominal: number): string {
  return "Rp " + nominal.toLocaleString("id-ID", { maximumFractionDigits: 0 });
}

/**
 * Satu baris delta per fitur: membandingkan perkiraan di modal biaya dengan
 * biaya nyata. Entri lama tanpa `estimatedIdr` **tidak** boleh dibaca sebagai
 * "lebih murah" — itu sebabnya kalimatnya "perkiraan tidak tercatat".
 */
function deltaPerkiraan(baris: { perkiraanIdr: number; selisihIdr: number }): string {
  if (baris.perkiraanIdr === 0) return "perkiraan tidak tercatat";
  if (baris.selisihIdr === 0) return "sesuai perkiraan";
  return baris.selisihIdr > 0
    ? `perkiraan +${rp(baris.selisihIdr)}`
    : `perkiraan −${rp(Math.abs(baris.selisihIdr))}`;
}

export default function AiSpendPanel({ batasIdr, pemakaian }: Props) {
  const [ringkas, setRingkas] = useState<RingkasAiSpend | null>(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let hidup = true;
    setGagal(false);
    void ringkasAiSpendBulanIni(batasIdr)
      .then((hasil) => { if (hidup) setRingkas(hasil); })
      .catch(() => { if (hidup) setGagal(true); });
    return () => { hidup = false; };
  }, [batasIdr]);

  return (
    <div className="rounded-lg bg-[var(--surface)] px-3 py-2.5 text-xs space-y-2">
      <p className="text-[var(--ink-strong)]" role="status" aria-live="polite">
        {pemakaian ? (
          <>
            Bulan ini: <strong>Rp {pemakaian.terpakaiIdr.toFixed(2)}</strong>
            {pemakaian.batasIdr !== undefined && <> dari batas Rp {pemakaian.batasIdr.toLocaleString("id-ID")}</>}
            {" · "}{pemakaian.jumlahPanggilan} panggilan
          </>
        ) : (
          <>Menghitung pemakaian…</>
        )}
      </p>

      {pemakaian && (
        <p className={pemakaian.terlampaui ? "font-semibold text-[var(--ink-danger)]" : "text-[var(--ink-muted)]"}>
          {pemakaian.terlampaui
            ? "Batas sudah terlampaui — tombol AI nonaktif sampai batas dinaikkan atau bulan berganti."
            : pemakaian.sisaIdr !== undefined
              ? `Sisa jatah Rp ${pemakaian.sisaIdr.toFixed(2)}.`
              : "Tanpa batas."}
        </p>
      )}

      {gagal ? (
        <p className="text-[var(--ink-muted)]">Rincian per fitur tidak bisa dibaca di perangkat ini.</p>
      ) : ringkas && ringkas.perFitur.length > 0 ? (
        <>
          <div className="flex items-center gap-3">
            <DonutChart
              segments={ringkas.perFitur.map((baris) => ({ label: baris.fitur, value: baris.biayaIdr }))}
              size={96}
              thickness={14}
              centerLabel="Bulan ini"
              centerValue={formatRupiahRingkas(ringkas.biayaIdr)}
              showLegend={false}
              ariaLabel="Komposisi biaya AI per fitur bulan ini"
            />
            <ul className="flex-1 space-y-1">
              {ringkas.perFitur.map((baris) => (
                <li key={baris.fitur}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[var(--ink-muted)]">{baris.fitur} · {baris.panggilan}×</span>
                    <span className="shrink-0 font-medium text-[var(--ink-strong)]">{rp(baris.biayaIdr)}</span>
                  </div>
                  <p className="text-[10px] text-[var(--ink-muted)]">{deltaPerkiraan(baris)}</p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[var(--ink-muted)]">
            {ringkas.proyeksiAkhirBulanIdr !== undefined
              ? <>
                  Laju ~{rp(ringkas.lajuHarianIdr ?? 0)} per hari · perkiraan akhir bulan{" "}
                  <strong className="text-[var(--ink-strong)]">{rp(ringkas.proyeksiAkhirBulanIdr)}</strong>.
                </>
              : <>Laju harian belum dihitung — butuh minimal {HARI_MINIM_PROYEKSI} hari berjalan.</>}
          </p>
        </>
      ) : ringkas ? (
        <p className="text-[var(--ink-muted)]">Belum ada panggilan AI bulan ini.</p>
      ) : (
        <p className="text-[var(--ink-muted)]">Menghitung rincian…</p>
      )}

      <p className="text-[var(--ink-muted)]">
        Riwayat ini tersimpan di perangkat ini saja: ia hilang saat data direset dan tidak ikut berkas backup.
        Token per panggilan tidak disimpan — yang dicatat hanya rupiah, dan perkiraan saat modal biaya dibuka.
      </p>
    </div>
  );
}
