import ProgressBar from "../../components/charts/ProgressBar";

/**
 * Langkah 4 "Detail": kartu skor keterlibatan sesi.
 *
 * Pilihan pemahaman dan fokus perbaikan sudah dipindah ke blok ketiga langkah
 * Kondisi (`PemahamanLanjut.tsx`) mengikuti Opsi B pemilik 2026-12-15. Rumus
 * D27 tidak berubah: skornya tetap dihitung `useEngagement` dari tujuh sinyal.
 */

/**
 * Ambang warna bar skor (C-10).
 *
 * Disamakan dengan kata band di `scoreLabel()` supaya bar dan katanya tidak
 * pernah berbeda: 9+ hijau · 7–8 biru · 5–6 kuning · <5 merah. `tone` dasar
 * merah penting — skor < 3 tidak cocok dengan ambang mana pun, dan tanpa itu
 * bar-nya jatuh ke warna bawaan ProgressBar (biru) yang salah arti.
 *
 * Warnanya **token** (`--bg-*-strong`), bukan palet hex: diukur 2026-10-05,
 * teks bertoken di atas keempat rona kartu skor bernilai 5,38–6,41:1 — di atas
 * ambang 4,5:1, sedangkan pasangan palet lama yang paling ketat 4,51:1.
 */
const SCORE_TONE_THRESHOLDS = [
  { pct: 90, tone: "green" as const },
  { pct: 70, tone: "blue" as const },
  { pct: 50, tone: "amber" as const },
  { pct: 30, tone: "red" as const },
];

interface ResponseStepProps {
  /** Skor sesi (0 = belum ada pengamatan). */
  engScore: number;
  /** Label rona skor; `null` bila skor belum dihitung. */
  engScoreInfo: { text: string; color: string; bg: string } | null;
}

export default function ResponseStep({ engScore, engScoreInfo }: ResponseStepProps) {
  return (
    <div className="px-4 space-y-4">
      {/* ══ Skor akhir (audit P2 #14) ══
          Tetap di langkah ini supaya angka yang dilihat tutor adalah angka yang
          benar-benar disimpan. Rumus D27 memakai tujuh sinyal pengamatan;
          pemahaman materi adalah label terpisah. */}
      <div className="rounded-2xl border border-[var(--border)] p-4">
        <p className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wide mb-2">Skor sesi</p>
        {engScoreInfo ? (
          /* C-10 (2026-10-05): donat SVG buatan sendiri diganti `ProgressBar`
             bersama. Alasannya bukan selera: angka donat lama dihitung dengan
             `(skor/10) * 100 * 0,879` — campuran persen dan keliling lingkaran
             yang tidak bisa dibaca siapa pun tanpa menghitung 2πr, dan gambarnya
             tidak punya nama untuk pembaca layar. Rona kartu + warna kata band
             tetap dari `scoreLabel()` (satu sumber, dijaga
             `engagementContrast.test.ts`), sedangkan bar-nya memakai token. */
          <div className="rounded-xl p-3" style={{ background: engScoreInfo.bg }}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-bold text-base" style={{ color: engScoreInfo.color }}>{engScoreInfo.text}</p>
              <p className="text-sm font-black" style={{ color: engScoreInfo.color }}>
                {engScore}<span className="text-xs font-bold">/10</span>
              </p>
            </div>
            <div className="mt-2">
              <ProgressBar
                value={engScore}
                max={10}
                size="sm"
                label="Keterlibatan"
                showPercent={false}
                tone="red"
                thresholds={SCORE_TONE_THRESHOLDS}
              />
            </div>
            <p className="text-xs mt-1.5" style={{ color: engScoreInfo.color }}>
              Skor keterlibatan hanya memakai indikator yang ditandai; respons akademik dicatat terpisah.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">
            Belum ada pengamatan pada sesi ini, jadi <span className="font-semibold">skor tidak dihitung</span> —
            sesi ini tidak akan masuk rata-rata keseriusan belajar. Kondisi yang tercatat (mis. “Seperti biasa”)
            tetap tersimpan sebagai fakta.
          </p>
        )}
      </div>
    </div>
  );
}
