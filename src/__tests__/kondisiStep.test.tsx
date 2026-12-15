import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KondisiStep from "../screens/captureSession/KondisiStep";
import ResponseStep from "../screens/captureSession/ResponseStep";
import type { EngagementState } from "../screens/captureSession/useEngagement";

const KOSONG: EngagementState = {
  prepared: false, focused: false, activeAsking: false, quickLearner: false,
  drowsy: false, playingPhone: false, needsRepetition: false, hwMissed: false,
  late: false, bathroomBreaks: false, restless: false, offTask: false,
};

type Props = Parameters<typeof KondisiStep>[0];

function markup(overrides: Partial<Props> = {}) {
  const props: Props = {
    flags: KOSONG,
    touched: false,
    mood: undefined,
    setMood: () => {},
    level: undefined,
    setLevel: () => {},
    situasiNote: "",
    setSituasiNote: () => {},
    behaviorTags: [],
    setBehaviorTags: () => {},
    showBehavior: false,
    setShowBehavior: () => {},
    responseTag: undefined,
    setResponseTag: () => {},
    needsWork: "",
    setNeedsWork: () => {},
    toggleFlag: () => {},
    resetEngagementFlags: () => {},
    undoAvailable: false,
    undo: () => {},
    onShowBehaviorInfo: () => {},
    ...overrides,
  };
  return renderToStaticMarkup(<KondisiStep {...props} />);
}

/** Potong markup menjadi tiga blok berdasarkan penanda data-blok. */
function blocks(html: string) {
  const p1 = html.indexOf('data-blok="pengamatan-skor"');
  const p2 = html.indexOf('data-blok="konteks-sesi"');
  const p3 = html.indexOf('data-blok="pemahaman-tindak-lanjut"');
  expect(p1).toBeGreaterThan(-1);
  expect(p2).toBeGreaterThan(p1);
  expect(p3).toBeGreaterThan(p2);
  return { satu: html.slice(p1, p2), dua: html.slice(p2, p3), tiga: html.slice(p3) };
}

describe("KondisiStep — Opsi B 2026-12-15: tiga blok yang jujur terhadap D27", () => {
  it("urutan blok: Pengamatan skor → Konteks sesi → Pemahaman & tindak lanjut", () => {
    const html = markup();
    const a = html.indexOf(">Pengamatan skor<");
    const b = html.indexOf(">Konteks sesi<");
    const c = html.indexOf(">Pemahaman &amp; tindak lanjut<");
    expect(a).toBeGreaterThan(-1);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });

  it("blok 1 hanya memuat tujuh sinyal skor dan tidak menjanjikan angka bobot", () => {
    const { satu, dua, tiga } = blocks(markup());
    for (const label of ["Sudah siap", "Sangat fokus", "Aktif bertanya", "Main HP", "Mengantuk", "Gelisah", "Sibuk sendiri"]) {
      expect(satu, `sinyal skor ${label} hilang dari blok 1`).toContain(label);
    }
    for (const label of ["Cepat paham", "Perlu diulang", "PR tidak dibuat", "Sering ke toilet"]) {
      expect(satu, `${label} bukan sinyal D27`).not.toContain(label);
      expect(tiga, `${label} tetap tersedia di pengamatan tambahan`).toContain(label);
    }
    expect(satu).not.toContain("+2");
    expect(satu).not.toContain("−1");
    expect(dua).not.toContain("Sudah siap");
    expect(tiga).not.toContain("Sudah siap");
  });

  it("blok 2 memuat kondisi les, suasana hati, situasi dan catatan bebas sebagai konteks", () => {
    const { dua } = blocks(markup({ situasiNote: "Kurang tidur" }));
    expect(dua).toContain("Kondisi les hari ini");
    expect(dua).toContain("Suasana hati");
    expect(dua).toContain("Situasi Hari Ini");
    expect(dua).toContain("Kurang tidur");
    expect(dua).not.toContain("Pemahaman Materi");
    expect(dua).not.toContain("Perlu Perbaikan");
  });

  it("blok 3 memuat pemahaman, fokus, perilaku, dan empat pengamatan tambahan", () => {
    const { tiga } = blocks(markup({
      responseTag: "misconception",
      needsWork: "ketelitian angka",
      showBehavior: true,
      behaviorTags: ["diligent"],
    }));
    expect(tiga).toContain("Pemahaman Materi");
    expect(tiga).toContain("Fokus Perbaikan Berikutnya");
    expect(tiga).toContain("Perilaku yang terlihat");
    expect(tiga).toContain("Pengamatan lain");
    expect(tiga).toContain("Miskonsepsi");
    expect(tiga).toContain("ketelitian angka");
    expect(tiga).toContain('aria-label="Info ');
    expect(tiga).not.toContain("Skor sesi");
  });

  it("tombol Kosongkan hanya tampil bila ada pengamatan/konteks yang bisa direset", () => {
    expect(markup()).not.toContain("Kosongkan pengamatan");
    const html = markup({ flags: { ...KOSONG, focused: true }, touched: true, undoAvailable: true });
    expect(html).toContain("Kosongkan pengamatan");
    expect(html).toContain("Batalkan");
  });
});

describe("ResponseStep — langkah Detail hanya menampilkan kartu skor", () => {
  it("tidak lagi memuat pemilih respons; memakai label skor yang diberikan", () => {
    const html = renderToStaticMarkup(
      <ResponseStep engScore={5.5} engScoreInfo={{ text: "Cukup", color: "#111827", bg: "#f3f4f6" }} />,
    );
    expect(html).toContain("Skor sesi");
    expect(html).toContain("Cukup");
    expect(html).toContain("5.5");
    expect(html).not.toContain("Pemahaman Materi");
    expect(html).not.toContain('role="radio"');
  });

  it("tanpa skor menampilkan penjelasan skor tidak dihitung", () => {
    const html = renderToStaticMarkup(<ResponseStep engScore={0} engScoreInfo={null} />);
    expect(html).toContain("skor tidak dihitung");
  });
});
