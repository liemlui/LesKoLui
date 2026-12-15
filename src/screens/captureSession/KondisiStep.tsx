import type { Dispatch, SetStateAction } from "react";
import { ENGAGEMENT_LEVELS } from "../../lib/engagement";
import { MOODS } from "../../lib/moods";
import { BEHAVIOR_TAGS } from "../../lib/responseTaxonomy";
import type { BehaviorTag } from "../../lib/responseTaxonomy";
import type { EngagementLevel } from "../../db/types";
import { engagementLevelClass } from "../../lib/toneStyles";
import { ChecklistIcon, RefreshIcon } from "../../components/icons";
import { SITUASI_CHIPS, ENGAGEMENT_FLAG_META } from "./constants";
import { hasSituasi, appendSituasi } from "./helpers";
import PemahamanLanjut from "./PemahamanLanjut";
import type { EngagementFlag, EngagementState } from "./useEngagement";
import {
  SCORED_POSITIVE_FLAGS, SCORED_ATTENTION_FLAGS, UNSCORED_ENGAGEMENT_FLAGS,
} from "./useEngagement";

/**
 * Langkah 3 "Kondisi" — tiga blok (Opsi B pemilik 2026-12-15).
 *
 * 1. Pengamatan skor: tujuh sinyal yang dihitung rumus D27, tanpa angka bobot
 *    palsu di tombol.
 * 2. Konteks sesi: kondisi les, suasana hati, situasi + catatan bebas. Semua
 *    tersimpan sebagai konteks dan tidak mengubah skor.
 * 3. Pemahaman & tindak lanjut: `responseTag`, fokus perbaikan, label perilaku,
 *    dan empat pengamatan tambahan — tersimpan tanpa ikut angka skor.
 *
 * State tetap milik `CaptureSession`/`useEngagement`; komponen ini hanya
 * presentasional agar daftar dan pemisahan blok bisa diuji dengan markup.
 */
interface KondisiStepProps {
  flags: EngagementState;
  /** Ada pengamatan yang tersentuh — termasuk `late` dari draf lama. */
  touched: boolean;
  mood?: string;
  setMood: (mood: string | undefined) => void;
  level?: EngagementLevel;
  setLevel: (level: EngagementLevel | undefined) => void;
  situasiNote: string;
  setSituasiNote: Dispatch<SetStateAction<string>>;
  behaviorTags: string[];
  setBehaviorTags: Dispatch<SetStateAction<string[]>>;
  showBehavior: boolean;
  setShowBehavior: (show: boolean) => void;
  responseTag?: string;
  setResponseTag: (tag: string | undefined) => void;
  needsWork: string;
  setNeedsWork: (value: string) => void;
  toggleFlag: (key: keyof EngagementState) => void;
  resetEngagementFlags: () => void;
  undoAvailable: boolean;
  undo: () => void;
  onShowBehaviorInfo: (tag: BehaviorTag) => void;
}

export default function KondisiStep({
  flags, touched, mood, setMood, level, setLevel,
  situasiNote, setSituasiNote, behaviorTags, setBehaviorTags,
  showBehavior, setShowBehavior, responseTag, setResponseTag,
  needsWork, setNeedsWork, toggleFlag, resetEngagementFlags,
  undoAvailable, undo, onShowBehaviorInfo,
}: KondisiStepProps) {
  const renderFlag = (key: EngagementFlag) => {
    const meta = ENGAGEMENT_FLAG_META[key];
    const active = Boolean(flags[key]);
    return (
      <button data-emoji-vocab="affect" key={key} type="button" onClick={() => toggleFlag(key)}
        aria-pressed={active}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-all ${
          active
            ? meta.tone === "positive"
              ? "border-[var(--border-success)] bg-[var(--bg-success-strong)] text-[var(--on-strong)]"
              : "border-[var(--border-danger)] bg-[var(--bg-danger-strong)] text-[var(--on-strong)]"
            : "border-[var(--border)] bg-[var(--surface-strong)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]"
        }`}>
        <span>{meta.icon}</span> {meta.label}
      </button>
    );
  };

  const appendSituasiChip = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setSituasiNote((prev) => appendSituasi(prev, clean));
  };

  return (
    <div className="px-4 space-y-4">

      {/* ══ BLOK 1 — pengamatan yang benar-benar dihitung D27 ══ */}
      <section aria-labelledby="kondisi-pengamatan-skor" data-blok="pengamatan-skor"
        className="rounded-xl border border-[var(--border)] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="kondisi-pengamatan-skor" className="text-sm font-bold text-[var(--ink-strong)]">
              Pengamatan skor
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Centang yang benar-benar terlihat. Hanya sinyal di blok ini yang dihitung ke skor keterlibatan.
            </p>
          </div>
          {undoAvailable && (
            <button type="button" onClick={undo}
              className="text-xs font-semibold text-[var(--ink-brand)] underline underline-offset-2 hover:text-[var(--ink-brand)]">
              ↩ Batalkan
            </button>
          )}
        </div>

        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--ink-success)]">Positif</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {SCORED_POSITIVE_FLAGS.map(renderFlag)}
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--ink-attention)]">Perlu perhatian</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {SCORED_ATTENTION_FLAGS.map(renderFlag)}
        </div>
        <p className="mt-2 text-xs text-[var(--ink-muted)]">
          Skor adalah ringkasan pengamatan, bukan penilaian tentang murid.
        </p>
      </section>

      {/* ══ BLOK 2 — konteks: tersimpan, tidak mengubah skor ══ */}
      <section aria-labelledby="kondisi-konteks-sesi" data-blok="konteks-sesi"
        className="rounded-xl border border-[var(--border)] p-3.5">
        <h3 id="kondisi-konteks-sesi" className="text-sm font-bold text-[var(--ink-strong)]">
          Konteks sesi
        </h3>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Disimpan apa adanya sebagai konteks untuk tutor dan AI. Bagian ini tidak menambah atau mengurangi skor.
        </p>

        {/* Kondisi umum: satu ketukan, tidak mengklaim indikator (audit P2 #12). */}
        <div className="mt-3">
          <p className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wide mb-2">
            Kondisi les hari ini
          </p>
          <div className="grid gap-2">
            {ENGAGEMENT_LEVELS.map((opt) => {
              const active = level === opt.value;
              return (
                <button data-emoji-vocab="affect" key={opt.value} type="button"
                  aria-pressed={active}
                  onClick={() => setLevel(active ? undefined : opt.value)}
                  className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                    active ? engagementLevelClass(opt.value, true) + " shadow-sm" : engagementLevelClass(opt.value, false)
                  }`}>
                  <span className="text-lg">{opt.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{opt.label}</span>
                    <span className={`block text-xs ${active ? "opacity-90" : "text-[var(--ink-muted)]"}`}>{opt.hint}</span>
                  </span>
                  {active && <span className="ml-auto text-sm font-bold">✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Suasana hati — konteks, bukan penilaian (audit P2 #15). */}
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <label className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wide">
            Suasana hati <span className="font-normal normal-case">(opsional)</span>
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {MOODS.map((m) => (
              <button data-emoji-vocab="affect" key={m.v} type="button"
                aria-pressed={mood === m.v}
                className={`rounded-full border px-3 py-2 text-sm transition-colors ${
                  mood === m.v ? "border-[var(--border-accent)] bg-[var(--accent-solid)] text-[var(--on-strong)]" : "border-[var(--border)] bg-[var(--surface-strong)] text-[var(--ink-muted)] hover:border-[var(--border-accent)]"
                }`}
                onClick={() => setMood(mood === m.v ? undefined : m.v)}>
                {m.icon} {m.v}
              </button>
            ))}
          </div>
        </div>

        {/* Situasi hari ini — konteks humanis, bukan perilaku. */}
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <label htmlFor="cs-situasi" className="label">🫶 Situasi Hari Ini <span className="text-[var(--ink-muted)] font-normal text-xs">(opsional)</span></label>
          <p className="text-xs text-[var(--ink-muted)] mt-1 mb-2">Cerita di balik sesi hari ini — mis. habis sakit, kurang tidur, ada acara keluarga. Konteks manusiawi untuk tutor &amp; AI saja (tidak dikirim ke WA ortu).</p>
          <textarea id="cs-situasi" className="input" rows={2} maxLength={200} value={situasiNote}
            onChange={(e) => setSituasiNote(e.target.value)}
            placeholder="Contoh: habis sakit, kurang tidur tadi malam, besok ulangan…" />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {SITUASI_CHIPS.map((c) => {
              const active = hasSituasi(situasiNote, c.label);
              return (
                <button data-emoji-vocab="affect" key={c.label} type="button"
                  onClick={() => appendSituasiChip(c.label)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    active ? "bg-[var(--bg-success-strong)] text-[var(--on-strong)] border-[var(--border-success)]" : "bg-[var(--surface-strong)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-success)] hover:bg-[var(--bg-success)]"}`}>
                  {c.icon} {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {(touched || mood || level) && (
          <div className="mt-3 border-t border-[var(--border)] pt-2 text-right">
            <button type="button" onClick={resetEngagementFlags}
              className="text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--ink-strong)]">
              <RefreshIcon size={13} className="mr-1 inline align-[-2px]" /> Kosongkan pengamatan &amp; mood
            </button>
          </div>
        )}
      </section>

      {/* ══ BLOK 3 — pemahaman & tindak lanjut, terpisah dari skor ══ */}
      <section aria-labelledby="kondisi-pemahaman-tindak-lanjut" data-blok="pemahaman-tindak-lanjut"
        className="rounded-xl border border-[var(--border)] p-3.5 space-y-4">
        <div>
          <h3 id="kondisi-pemahaman-tindak-lanjut" className="text-sm font-bold text-[var(--ink-strong)]">
            Pemahaman &amp; tindak lanjut
          </h3>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Dimensi terpisah dari skor keterlibatan. Pemahaman memakai label respons apa adanya; tidak ada angka gabungan.
          </p>
        </div>

        <PemahamanLanjut
          responseTag={responseTag}
          setResponseTag={setResponseTag}
          needsWork={needsWork}
          setNeedsWork={setNeedsWork}
        />

        {/* Empat pengamatan tambahan: tetap tersimpan, tidak dihitung D27. */}
        <div className="border-t border-[var(--border)] pt-4">
          <p className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wide">
            Pengamatan lain <span className="font-normal normal-case">(tersimpan, tidak dihitung ke skor)</span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Tetap dicatat sebagai bahan catatan dan AI; tidak mengubah skor keterlibatan.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {UNSCORED_ENGAGEMENT_FLAGS.map(renderFlag)}
          </div>
        </div>

        {/* Label perilaku — observasi, bukan angka. */}
        <div className="border-t border-[var(--border)] pt-4">
          <button type="button"
            className="flex items-center justify-between w-full px-3 py-2 rounded-lg bg-[var(--surface)] text-sm font-semibold text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] transition-colors"
            aria-expanded={showBehavior}
            onClick={() => setShowBehavior(!showBehavior)}>
            <span><ChecklistIcon size={13} className="mr-1 inline align-[-2px]" /> Perilaku yang terlihat <span className="font-normal text-[var(--ink-muted)]">(opsional — konteks &amp; laporan)</span></span>
            <div className="flex items-center gap-2">
              {behaviorTags.length > 0 && (
                <span className="bg-[var(--accent-tint)] text-[var(--ink-purple)] text-xs font-bold px-2 py-0.5 rounded-full">{behaviorTags.length}</span>
              )}
              <span className="text-[var(--ink-muted)]">{showBehavior ? "▲" : "▼"}</span>
            </div>
          </button>
          {showBehavior && (
            <div className="p-3 mt-2 rounded-lg space-y-4 bg-[var(--surface-strong)]">
              {([
                ["positive", "✨ Perilaku Positif", "green"],
                ["neutral", "📊 Perilaku Netral", "gray"],
                ["negative", "⚠️ Perilaku Negatif", "orange"],
              ] as const).map(([valence, heading, tone]) => (
                <div key={valence}>
                  <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${
                    tone === "green" ? "text-[var(--ink-success)]" : tone === "orange" ? "text-[var(--ink-attention)]" : "text-[var(--ink-muted)]"
                  }`}>{heading}</p>
                  <div className="flex flex-wrap gap-2">
                    {BEHAVIOR_TAGS.filter((t) => t.valence === valence).map((tag) => {
                      const active = behaviorTags.includes(tag.id);
                      const activeClass = tone === "green" ? "bg-[var(--bg-success-strong)] border-[var(--border-success)]"
                        : tone === "orange" ? "bg-[var(--bg-attention-strong)] border-[var(--border-attention)]" : "bg-[var(--surface-inverse)] border-[var(--border-strong)]";
                      return (
                        <div key={tag.id} className="flex items-center gap-1">
                          <button data-emoji-vocab="affect" type="button"
                            aria-pressed={active}
                            onClick={() => setBehaviorTags((prev) => prev.includes(tag.id) ? prev.filter((x) => x !== tag.id) : [...prev, tag.id])}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                              active ? `${activeClass} text-[var(--on-strong)]` : "bg-[var(--surface-strong)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-strong)]"}`}>
                            <span>{tag.icon}</span> {tag.label}
                          </button>
                          <button type="button"
                            aria-label={`Info ${tag.label}`}
                            onClick={(e) => { e.stopPropagation(); onShowBehaviorInfo(tag); }}
                            className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-xs border transition-all ${
                              active ? "bg-[var(--surface-inverse)] text-[var(--on-strong)] border-[var(--border-strong)]" : "bg-[var(--surface-strong)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-strong)]"}`}>
                            ⓘ
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
