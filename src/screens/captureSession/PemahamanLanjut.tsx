import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { RESPONSE_TAGS } from "../../lib/responseTaxonomy";
import { RefreshIcon } from "../../components/icons";
import { nextRadioIndex } from "./helpers";

/**
 * Pilihan pemahaman materi dan fokus perbaikan untuk blok ketiga langkah
 * Kondisi ("Pemahaman & tindak lanjut").
 *
 * Dipisah dari `ResponseStep.tsx` (kartu skor di langkah Detail) mengikuti
 * Opsi B pemilik 2026-12-15. Tidak ada rumus atau nilai yang dihitung di sini:
 * `responseTag` adalah label pemahaman apa adanya dan tidak masuk skor
 * keterlibatan D27.
 */

/**
 * Urutan pilihan di tiap grup radio (C-03 opsi **c2**, keputusan pemilik
 * 2026-10-05). Urutannya **sama dengan urutan visual**, karena panah ←/→
 * memindahkan pilihan mengikuti urutan ini.
 *
 * `ALL_RESPONSE_IDS` menggabungkan ketiga blok daftar penuh menjadi **satu** grup
 * (blok hanya pengelompokan visual) — sejalan dengan `role="radiogroup"` yang
 * dipasang di wadahnya, bukan di tiap blok.
 */
const QUICK_IDS = ["correct-independent", "partial-correct", "misconception"] as const;
const RESPONSE_GROUP_IDS = [
  ["correct-independent", "correct-with-prompt", "can-explain-orally", "transfer-attempt", "metacognitive"],
  ["partial-correct", "can-do-procedurally", "guessing"],
  ["misconception", "prerequisite-gap"],
] as const;
const ALL_RESPONSE_IDS = RESPONSE_GROUP_IDS.flat();

interface PemahamanLanjutProps {
  /** Tag respons akademik terpilih (kunci `RESPONSE_TAGS`). */
  responseTag?: string;
  setResponseTag: (tag: string | undefined) => void;
  /** Kolom "Fokus Perbaikan Berikutnya" — jadi bahan follow-up laporan. */
  needsWork: string;
  setNeedsWork: (value: string) => void;
}

export default function PemahamanLanjut({
  responseTag, setResponseTag, needsWork, setNeedsWork,
}: PemahamanLanjutProps) {
  /**
   * **Satu-satunya penulis `responseTag` di blok ini (C-03).**
   *
   * Sebelumnya tombol "Isi cepat" menulis tag langsung, sedangkan daftar panjang
   * di bawah menyalakan/mematikan pilihannya sendiri — dua jalan yang bisa
   * berbeda arti tanpa terlihat. Sekarang keduanya memakai fungsi ini, jadi
   * menyorot pilihan di satu grup selalu menyorot pilihan yang sama di grup lain.
   * Ketuk pilihan yang sama = membatalkan pilihan (perilaku daftar panjang yang
   * sudah berlaku sejak awal).
   */
  const chooseResponse = (id: string) => setResponseTag(responseTag === id ? undefined : id);

  /**
   * **C-03 opsi c2 (2026-10-05): perilaku keyboard pola radiogroup.**
   *
   * Pola WAI-ARIA untuk radiogroup: **Tab masuk sekali** ke pilihan yang sedang
   * terpilih (`tabIndex` bergulir), lalu **panah** berpindah antar pilihan —
   * dan perpindahan itu sekaligus memilih (`selection follows focus`). Sebelumnya
   * Tab harus melewati ke-13 pilihan satu per satu dan panah tidak melakukan apa
   * pun. Tombol `Kosongkan` tetap **di luar** grup, jadi ia tetap punya tempat di
   * urutan Tab.
   *
   * `selectResponse` dipakai khusus oleh keyboard: panah **tidak boleh**
   * mematikan pilihan seperti ketukan ulang (`chooseResponse`), karena
   * "berpindah ke pilihan yang sudah aktif" bukan maksud membatalkan.
   */
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectResponse = (id: string) => setResponseTag(id);

  /** Pilihan yang menerima fokus Tab di dalam satu grup (roving tabindex). */
  const tabStopId = (ids: readonly string[]) =>
    ids.includes(responseTag ?? "") ? (responseTag as string) : ids[0];

  const handleGroupKeyDown = (ids: readonly string[]) => (e: KeyboardEvent<HTMLDivElement>) => {
    const next = nextRadioIndex(e.key, ids.indexOf(responseTag ?? ""), ids.length);
    if (next === null) return;          // bukan tombol navigasi grup → biarkan perilaku bawaan
    e.preventDefault();
    const id = ids[next];
    selectResponse(id);
    optionRefs.current[id]?.focus();
  };

  const quickTabStop = tabStopId(QUICK_IDS);
  const fullTabStop = tabStopId(ALL_RESPONSE_IDS);

  return (
    <div className="space-y-4">

      {/* Quick Presets — isi cepat kualitas respons (tidak menyentuh kolom
          "Fokus perbaikan"; hapus otomatis isian pengguna dihapus di sini
          karena itu kehilangan data tanpa peringatan — audit C-04) */}
      <div>
        <label className="label" id="cs-isi-cepat">⚡ Isi cepat (respons) <span className="text-[var(--ink-muted)] font-normal text-xs">(pilih satu)</span></label>
        <div className="flex flex-wrap gap-2">
          {/* C-03: tiga tombol ini satu grup pilihan (radio), bukan tiga aksi
              lepas — dan "Kosongkan" sengaja di LUAR grup karena ia bukan
              pilihan respons. */}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="cs-isi-cepat" onKeyDown={handleGroupKeyDown(QUICK_IDS)}>
          <button type="button" role="radio" aria-checked={responseTag === "correct-independent"}
            tabIndex={quickTabStop === "correct-independent" ? 0 : -1}
            ref={(el) => { optionRefs.current["correct-independent"] = el; }}
            onClick={() => chooseResponse("correct-independent")}
            className={`px-3 py-2 rounded-full text-sm font-semibold border transition-colors ${
              responseTag === "correct-independent"
                ? "bg-[var(--bg-success-strong)] text-[var(--on-strong)] border-[var(--border-success)]"
                : "bg-[var(--bg-success)] text-[var(--ink-success)] border-[var(--border-success)] hover:bg-[var(--bg-success)]"}`}>
             Lancar
          </button>
          <button type="button" role="radio" aria-checked={responseTag === "partial-correct"}
            tabIndex={quickTabStop === "partial-correct" ? 0 : -1}
            ref={(el) => { optionRefs.current["partial-correct"] = el; }}
            onClick={() => chooseResponse("partial-correct")}
            className={`px-3 py-2 rounded-full text-sm font-semibold border transition-colors ${
              responseTag === "partial-correct"
                ? "bg-[var(--bg-warn-strong)] text-[var(--on-strong)] border-[var(--border-warn)]"
                : "bg-[var(--bg-warn)] text-[var(--ink-warn)] border-[var(--border-warn)] hover:bg-[var(--bg-warn)]"}`}>
             Butuh Latihan
          </button>
          <button type="button" role="radio" aria-checked={responseTag === "misconception"}
            tabIndex={quickTabStop === "misconception" ? 0 : -1}
            ref={(el) => { optionRefs.current["misconception"] = el; }}
            onClick={() => chooseResponse("misconception")}
            className={`px-3 py-2 rounded-full text-sm font-semibold border transition-colors ${
              responseTag === "misconception"
                ? "bg-[var(--bg-danger-strong)] text-[var(--on-strong)] border-[var(--ink-danger)]"
                : "bg-[var(--bg-danger)] text-[var(--ink-danger)] border-[var(--border-danger)] hover:bg-[var(--bg-danger)]"}`}>
             Miskonsepsi
          </button>
          </div>
          <button type="button"
            onClick={() => { setResponseTag(undefined); setNeedsWork(""); }}
            className="px-3 py-2 rounded-full text-sm font-semibold bg-[var(--surface-strong)] text-[var(--ink-muted)] border border-[var(--border)] hover:bg-[var(--surface)] transition-colors">
            <RefreshIcon size={13} className="mr-1 inline align-[-2px]" /> Kosongkan
          </button>
        </div>
        <p className="text-xs text-[var(--ink-muted)] mt-2">
          “Kosongkan” menghapus pilihan respons sekaligus isi kolom Fokus perbaikan.
        </p>
      </div>

      {/* Kualitas Respons Akademik — satu grup pilihan (C-03). Tiga blok di
          dalamnya hanya pengelompokan visual; pilihannya tetap satu grup, jadi
          `role="radiogroup"` dipasang di wadah ini (bukan di tiap blok). */}
      <div>
        <label className="label" id="cs-kualitas-respons">🎓 Pemahaman Materi <span className="text-[var(--ink-muted)] font-normal text-xs">(pilih satu)</span></label>
        <div className="space-y-3 mt-2" role="radiogroup" aria-labelledby="cs-kualitas-respons" onKeyDown={handleGroupKeyDown(ALL_RESPONSE_IDS)}>
          {/* ── Pemahaman Baik ── */}
          <div>
            <p className="text-xs font-semibold text-[var(--ink-success)] uppercase tracking-wide mb-1.5">✨ Pemahaman Baik</p>
            <div className="flex flex-wrap gap-1.5">
              {RESPONSE_TAGS.filter(t => ["correct-independent","correct-with-prompt","can-explain-orally","transfer-attempt","metacognitive"].includes(t.id)).map((tag) => {
                return (
                  <button data-emoji-vocab="affect" key={tag.id} type="button" role="radio" aria-checked={responseTag === tag.id}
                    tabIndex={fullTabStop === tag.id ? 0 : -1}
                    ref={(el) => { optionRefs.current[tag.id] = el; }}
                    onClick={() => chooseResponse(tag.id)}
                    className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      responseTag === tag.id
                        ? "bg-[var(--bg-success-strong)] text-[var(--on-strong)] border-[var(--border-success)] shadow-sm"
                        : "bg-[var(--surface-strong)] text-[var(--ink-strong)] border-[var(--border)] hover:border-[var(--border-success)] hover:bg-[var(--bg-success)]"}`}>
                    <span>{tag.icon}</span> {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Perlu Pendalaman ── */}
          <div>
            <p className="text-xs font-semibold text-[var(--ink-warn)] uppercase tracking-wide mb-1.5">📊 Perlu Pendalaman</p>
            <div className="flex flex-wrap gap-1.5">
              {RESPONSE_TAGS.filter(t => ["partial-correct","can-do-procedurally","guessing"].includes(t.id)).map((tag) => {
                return (
                  <button data-emoji-vocab="affect" key={tag.id} type="button" role="radio" aria-checked={responseTag === tag.id}
                    tabIndex={fullTabStop === tag.id ? 0 : -1}
                    ref={(el) => { optionRefs.current[tag.id] = el; }}
                    onClick={() => chooseResponse(tag.id)}
                    className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      responseTag === tag.id
                        ? "bg-[var(--bg-warn-strong)] text-[var(--on-strong)] border-[var(--border-warn)] shadow-sm"
                        : "bg-[var(--surface-strong)] text-[var(--ink-strong)] border-[var(--border)] hover:border-[var(--border-warn)] hover:bg-[var(--bg-warn)]"}`}>
                    <span>{tag.icon}</span> {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Perlu Perhatian ── */}
          <div>
            <p className="text-xs font-semibold text-[var(--ink-danger)] uppercase tracking-wide mb-1.5">⚠️ Respons Perlu Perhatian</p>
            <div className="flex flex-wrap gap-1.5">
              {RESPONSE_TAGS.filter(t => ["misconception","prerequisite-gap"].includes(t.id)).map((tag) => {
                return (
                  <button data-emoji-vocab="affect" key={tag.id} type="button" role="radio" aria-checked={responseTag === tag.id}
                    tabIndex={fullTabStop === tag.id ? 0 : -1}
                    ref={(el) => { optionRefs.current[tag.id] = el; }}
                    onClick={() => chooseResponse(tag.id)}
                    className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      responseTag === tag.id
                        ? "bg-[var(--bg-danger-strong)] text-[var(--on-strong)] border-[var(--ink-danger)] shadow-sm"
                        : "bg-[var(--surface-strong)] text-[var(--ink-strong)] border-[var(--border)] hover:border-[var(--border-danger)] hover:bg-[var(--bg-danger)]"}`}>
                    <span>{tag.icon}</span> {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected tag description */}
          {responseTag && (() => {
            const tag = RESPONSE_TAGS.find(t => t.id === responseTag);
            if (!tag) return null;
            return (
              <div className="bg-[var(--brand-tint)] border border-[var(--brand-tint-strong)] rounded-xl px-3.5 py-2.5">
                <p className="text-xs text-[var(--ink-strong)] leading-relaxed">
                  <span className="font-semibold">{tag.icon} {tag.label}:</span> {tag.description}
                </p>
                <p className="text-xs text-[var(--ink-brand)] mt-1">
                  💡 {tag.teacherNote}
                </p>
              </div>
            );
          })()}
        </div>
        <p className="text-xs text-[var(--ink-muted)] mt-2">
          Pemahaman materi dicatat sebagai label apa adanya — tidak dihitung ke skor keterlibatan.
        </p>
      </div>

      {/* Fokus perbaikan — jadi bahan follow-up saat nilai akhir keluar */}
      <div>
        <label htmlFor="cs-perhatian" className="label">🎯 Fokus Perbaikan Berikutnya</label>
        <input id="cs-perhatian" className="input" maxLength={150} placeholder="mis. ketelitian angka, time management" value={needsWork}
          onChange={(e) => setNeedsWork(e.target.value)} />
      </div>

    </div>
  );
}
