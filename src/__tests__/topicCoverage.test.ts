import { describe, it, expect } from "vitest";
import {
  IB_TOPICS,
  TOPIC_INDEX_SUBJECTS,
  normalizeSubject,
  resolveSubjectAliases,
  searchTopics,
  searchTopicsExpanded,
  browseTopicsForSubjects,
} from "../lib/ibTopics";
import {
  IB_MYP_SUBJECTS, IB_DP_GROUPS, CAMBRIDGE_LOWER_SECONDARY_GROUPS, CAMBRIDGE_IGCSE_GROUPS, CAMBRIDGE_OLEVEL_GROUPS,
  CAMBRIDGE_ASLEVEL_GROUPS, AP_GROUPS, NATIONAL_GROUPS,
} from "../lib/ibSubjects";

/**
 * TEST PENJAGA CAKUPAN MAPEL ↔ TOPIK (audit P0)
 *
 * Tujuan: setiap mapel yang BISA DIPILIH tutor di layar harus terbukti salah satu dari:
 *   (a) punya topik pada level kurikulumnya sendiri, atau
 *   (b) tertaut ke mapel lain lewat `TOPIC_SUBJECT_ALIASES` di `lib/ibTopics.ts`, atau
 *   (c) terdaftar SADAR di `KNOWN_TOPIcless` di bawah sebagai mapel yang katalognya
 *       memang belum ada.
 *
 * Kenapa penting: sebelum P0, 30 mapel IGCSE dan 6 mapel MYP tidak menemukan satu pun
 * topiknya karena nama ber-kode ("Mathematics (0580)") tidak pernah dipertemukan dengan
 * nama indeks ("Mathematics") — dan tidak ada test yang menangkapnya. Test ini GAGAL
 * begitu ada mapel baru ditambahkan ke `lib/ibSubjects.ts` tanpa keputusan sadar.
 */

type LevelRule = (level: string) => boolean;

const CURRICULA: ReadonlyArray<{
  name: string;
  subjects: readonly string[];
  levelRule: LevelRule;
}> = [
  { name: "IB MYP", subjects: IB_MYP_SUBJECTS, levelRule: (l) => l.toLowerCase().startsWith("myp") },
  { name: "IB DP", subjects: IB_DP_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase() === "dp" },
  { name: "Cambridge Lower Secondary", subjects: CAMBRIDGE_LOWER_SECONDARY_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase().startsWith("cambridge lower secondary stage ") },
  { name: "Cambridge IGCSE", subjects: CAMBRIDGE_IGCSE_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase() === "igcse" },
  { name: "Cambridge O Level", subjects: CAMBRIDGE_OLEVEL_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase().startsWith("o level") },
  { name: "Cambridge AS/A Level", subjects: CAMBRIDGE_ASLEVEL_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase().startsWith("a level") },
  { name: "AP", subjects: AP_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => l.toLowerCase() === "ap" },
  { name: "National", subjects: NATIONAL_GROUPS.flatMap((g) => g.subjects), levelRule: (l) => /^(smp|sma)/.test(l.toLowerCase()) },
];

/**
 * Mapel yang katalog topiknya MEMANG BELUM ADA. Ini bukan daftar "sudah beres" —
 * ini daftar pekerjaan. Setiap penambahan mapel ke `ibSubjects.ts` yang tidak
 * punya topik akan menggagalkan test pertama sampai entri di bawah diputuskan.
 * Hapus dari daftar ini begitu katalognya diisi (mis. oleh audit §6 P3).
 */
const KNOWN_TOPIcless: ReadonlyArray<readonly [string, string]> = [];

const knownSet = new Set(KNOWN_TOPIcless.map(([c, s]) => `${c} :: ${s}`));

/** Mapel indeks (beserta aliasnya) yang punya topik pada level tertentu. */
function indexedSubjectsAtLevel(levelRule: LevelRule): Set<string> {
  const out = new Set<string>();
  for (const t of IB_TOPICS) {
    if (!levelRule(t.level)) continue;
    for (const alias of resolveSubjectAliases(t.subject)) out.add(normalizeSubject(alias));
  }
  return out;
}

describe("cakupan mapel ↔ topik (test penjaga P0)", () => {
  for (const { name, subjects, levelRule } of CURRICULA) {
    it(`${name}: setiap mapel punya topik di levelnya, atau terdaftar sadar sebagai belum ada katalog`, () => {
      const indexed = indexedSubjectsAtLevel(levelRule);
      const offenders: string[] = [];
      for (const subject of subjects) {
        const matched = resolveSubjectAliases(subject).some((alias) =>
          indexed.has(normalizeSubject(alias)),
        );
        if (matched) continue;
        if (knownSet.has(`${name} :: ${subject}`)) continue;
        offenders.push(subject);
      }
      expect(
        offenders,
        `Mapel tanpa topik yang belum terdaftar di KNOWN_TOPIcless: ${offenders.join(" | ")}`,
      ).toEqual([]);
    });
  }

  it("mapel ber-kode Cambridge kini menemukan topik levelnya sendiri (inti perbaikan T-01)", () => {
    const igcse = indexedSubjectsAtLevel((l) => l.toLowerCase() === "igcse");
    for (const coded of [
      "Mathematics (0580)", "Additional Mathematics (0606)", "International Mathematics (0607)",
      "Biology (0610)", "Chemistry (0620)", "Physics (0625)",
      "Economics (0455)", "Business Studies (0450)", "History (0470)", "Geography (0460)",
      "Computer Science (0478)",
    ]) {
      expect(
        resolveSubjectAliases(coded).some((a) => igcse.has(normalizeSubject(a))),
        `${coded} tidak menemukan satu pun topik IGCSE`,
      ).toBe(true);
    }

    const olevel = indexedSubjectsAtLevel((l) => l.toLowerCase().startsWith("o level"));
    for (const coded of [
      "Physics (5054)", "Chemistry (5070)", "Economics (2281)", "Mathematics (4024)",
      "Additional Mathematics (4037)", "Biology (5090)",
    ]) {
      expect(
        resolveSubjectAliases(coded).some((a) => olevel.has(normalizeSubject(a))),
        `${coded} tidak menemukan satu pun topik O Level`,
      ).toBe(true);
    }

    const alevel = indexedSubjectsAtLevel((l) => l.toLowerCase().startsWith("a level"));
    for (const coded of [
      "Biology (9700)", "Chemistry (9701)", "Physics (9702)", "Mathematics (9709)",
      "Further Mathematics (9231)", "Economics (9708)", "Psychology (9990)",
      "Computer Science (9618)",
    ]) {
      expect(
        resolveSubjectAliases(coded).some((a) => alevel.has(normalizeSubject(a))),
        `${coded} tidak menemukan satu pun topik A Level`,
      ).toBe(true);
    }

    const ap = indexedSubjectsAtLevel((l) => l.toLowerCase() === "ap");
    for (const subject of [
      "AP Precalculus", "AP Computer Science Principles",
      "AP Physics 2", "AP Physics C: Electricity & Magnetism", "AP European History",
      "AP US Government & Politics", "AP Comparative Government & Politics", "AP Human Geography",
      "AP English Literature & Composition",
    ]) {
      expect(
        resolveSubjectAliases(subject).some((a) => ap.has(normalizeSubject(a))),
        `${subject} tidak menemukan satu pun topik AP`,
      ).toBe(true);
    }
  });

  it("catatan KNOWN_TOPIcless menunjuk mapel yang benar-benar ada di daftar kurikulum", () => {
    const all = new Map(CURRICULA.map((c) => [c.name, new Set(c.subjects)]));
    for (const [curriculum, subject] of KNOWN_TOPIcless) {
      expect(all.get(curriculum), `kurikulum tak dikenal: ${curriculum}`).toBeDefined();
      expect(
        all.get(curriculum)!.has(subject),
        `"${subject}" tidak ada lagi di ${curriculum} — perbarui KNOWN_TOPIcless`,
      ).toBe(true);
    }
  });
});

describe("normalizeSubject()", () => {
  it("membuang kode silabus, tanda baca, dan diakritik", () => {
    expect(normalizeSubject("Mathematics (0580)")).toBe("mathematics");
    expect(normalizeSubject("Biology (9700)")).toBe("biology");
    // Varian SL/HL ditangani lewat alias, bukan lewat pemotongan otomatis:
    expect(normalizeSubject("Theory of Knowledge (TOK)")).toBe("theory of knowledge");
    expect(normalizeSubject("Environmental Systems & Societies")).toBe("environmental systems and societies");
    expect(normalizeSubject("  Bahasa   Indonesia  ")).toBe("bahasa indonesia");
    expect(normalizeSubject("Français")).toBe("francais");
    expect(normalizeSubject("")).toBe("");
  });

  it("tidak pernah melempar untuk input aneh", () => {
    expect(() => normalizeSubject("(((")).not.toThrow();
    expect(() => normalizeSubject("& & &")).not.toThrow();
    expect(normalizeSubject("& & &")).toBe("and and and");
  });
});

describe("resolveSubjectAliases() — penggabungan nama kembar (audit T-08)", () => {
  it("ESS dan Environmental Systems & Societies menunjuk himpunan yang sama", () => {
    expect(new Set(resolveSubjectAliases("ESS"))).toEqual(
      new Set(resolveSubjectAliases("Environmental Systems & Societies")),
    );
  });

  it("TOK dan Theory of Knowledge menunjuk himpunan yang sama", () => {
    expect(new Set(resolveSubjectAliases("TOK"))).toEqual(
      new Set(resolveSubjectAliases("Theory of Knowledge (TOK)")),
    );
  });

  it("Math dan Mathematics menunjuk himpunan yang sama; Matematika BERDIRI SENDIRI", () => {
    const a = new Set(resolveSubjectAliases("Math"));
    expect(new Set(resolveSubjectAliases("Mathematics"))).toEqual(a);
    // "Matematika" sengaja TIDAK digabung: keduanya kurikulum berbeda, dan
    // penggabungan pernah membuat murid Nasional menerima topik IB MYP.
    expect(resolveSubjectAliases("Matematika")).toEqual(["Matematika"]);
    expect(a.has("Matematika")).toBe(false);
  });

  it("mapel tanpa pemetaan mengembalikan bentuk normalisasinya, bukan mapel lain", () => {
    // "Marine Science" sengaja dipakai sebagai contoh mapel yang memang belum
    // punya katalog (masih terdaftar di `KNOWN_TOPIcless`) supaya contohnya tidak
    // basi begitu katalog baru ditambahkan — dulu tes ini memakai "Global Politics",
    // dan rusak begitu katalog DP-nya diisi (putaran 2 #3).
    expect(resolveSubjectAliases("Marine Science")).toEqual(["marine science"]);
    expect(resolveSubjectAliases("Penjaskes")).toEqual(["penjaskes"]);
  });

  it("setiap nama indeks topik mengenali dirinya sendiri", () => {
    for (const subject of TOPIC_INDEX_SUBJECTS) {
      expect(
        resolveSubjectAliases(subject).map(normalizeSubject),
        `${subject} tidak mengenali dirinya sendiri`,
      ).toContain(normalizeSubject(subject));
    }
  });

  it("setiap kunci alias benar-benar ada di indeks topik (tidak ada alias mati)", () => {
    // Alias mati berbahaya: ia terlihat seperti "sudah dipetakan" padahal tidak
    // pernah menghasilkan topik. Ini yang membuat estimasi cakupan menipu.
    const indexedNames = new Set(IB_TOPICS.map((t) => normalizeSubject(t.subject)));
    const dead = [...TOPIC_INDEX_SUBJECTS].filter((key) => !indexedNames.has(normalizeSubject(key)));
    expect(dead, `Kunci alias tanpa entri di IB_TOPICS: ${dead.join(" | ")}`).toEqual([]);
  });

  it("tidak ada penulisan yang dipetakan ke dua mapel berbeda (tabrakan alias)", () => {
    // normalizeSubject membuat dua penulisan yang berbeda bisa bertabrakan;
    // cek tidak ada nama indeks yang "tertelan" oleh grup lain.
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    for (const subject of TOPIC_INDEX_SUBJECTS) {
      const key = normalizeSubject(subject);
      const owner = seen.get(key);
      if (owner && owner !== subject) collisions.push(`${key}: ${owner} vs ${subject}`);
      seen.set(key, subject);
    }
    expect(collisions).toEqual([]);
  });
});

describe("searchTopics() — level & mapel tidak boleh bocor", () => {
  it("Cambridge Lower Secondary Science (0893) menemukan strand Stage 7 tanpa bocor ke IGCSE", () => {
    const subject = "Cambridge Lower Secondary Science (0893)";
    const groups = browseTopicsForSubjects([subject], "Stage 7", "Cambridge Lower Secondary");
    expect(groups).toHaveLength(6);
    const topics = groups.flatMap((group) => group.topics);
    expect(topics.every((topic) =>
      topic.level === "Cambridge Lower Secondary Stage 7",
    )).toBe(true);
    // Kelengkapan terhadap Curriculum Framework 0893 Stage 7: 72 learning
    // objective, 19 TWS + 11 Biology + 18 Chemistry + 11 Physics + 8 Earth
    // and Space + 5 Science in Context. Setiap butir wajib memuat kodenya.
    expect(topics).toHaveLength(72);
    const perStrand = groups.map((group): [string, number] => [
      group.topics[0]?.unit ?? group.unit,
      group.topics.length,
    ]);
    expect(Object.fromEntries(perStrand)).toEqual({
      "Biology": 11,
      "Chemistry": 18,
      "Physics": 11,
      "Earth and Space": 8,
      "Thinking and Working Scientifically": 19,
      "Science in Context": 5,
    });
    const codes = topics.map((topic) => topic.topic.match(/^7[A-Za-z]+\.\d{2}/)?.[0]);
    expect(codes.every(Boolean)).toBe(true);
    expect(new Set(codes).size).toBe(72);

    expect(browseTopicsForSubjects([subject], "Stage 7", "Cambridge IGCSE")).toEqual([]);
    expect(browseTopicsForSubjects([subject], "Stage 8", "Cambridge Lower Secondary")).toEqual([]);
    const { results, meta } = searchTopicsExpanded("living things", {
      subject, curriculum: "Cambridge Lower Secondary", grade: "Grade 7",
    });
    expect(results.length).toBeGreaterThan(0);
    expect(meta.inLevel).toBe(true);
    expect(results.every((topic) => topic.level === "Cambridge Lower Secondary Stage 7")).toBe(true);
  });

  it("kueri 'algebra' pada Mathematics (0580) hanya mengembalikan topik IGCSE", () => {
    const { results, meta } = searchTopicsExpanded("algebra", {
      subject: "Mathematics (0580)", curriculum: "Cambridge IGCSE",
    });
    expect(results.length).toBeGreaterThan(0);
    expect(meta.inLevel).toBe(true);
    expect(meta.offLevelFallback).toBe(false);
    for (const r of results) expect(r.level).toBe("IGCSE");
  });

  it("kueri 'cell' pada Biology (0610) hanya mengembalikan topik IGCSE", () => {
    const { results, meta } = searchTopicsExpanded("cell", {
      subject: "Biology (0610)", curriculum: "Cambridge IGCSE",
    });
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) expect(r.level).toBe("IGCSE");
    expect(meta.inLevel).toBe(true);
  });

  it("kueri 'power' pada Global Politics TIDAK lagi mengembalikan topik Matematika (audit T-04)", () => {
    const results = searchTopics("power", { subject: "Global Politics", curriculum: "IB DP" });
    const mathHits = results.filter((r) => /math/i.test(r.subject));
    expect(mathHits.map((r) => r.subject)).toEqual([]);
  });

  it("kueri 'teks' pada Bahasa Indonesia (0538) tidak mengembalikan topik Matematika", () => {
    const results = searchTopics("teks", { subject: "Bahasa Indonesia (0538)", curriculum: "Cambridge IGCSE" });
    for (const r of results) {
      expect(normalizeSubject(r.subject)).toContain("bahasa");
    }
  });

  it("hasil level lain dilaporkan lewat meta, bukan disamarkan (audit T-03)", () => {
    // Perlu mapel yang topiknya HANYA ada di level lain. Dulu tes ini memakai
    // "Global Politics" karena katalog DP-nya memang kosong; sejak katalog DP
    // diisi (putaran 2 #3), contoh itu tidak lagi menghasilkan fallback — jadi
    // dipakai "French (0520)" IGCSE (katalognya masih kosong) dengan kata yang
    // benar-benar ada di topik "French B" (tingkat DP): "crite" dari
    // "Compréhension écrite".
    const { results, meta } = searchTopicsExpanded("crite", {
      subject: "French (0520)", curriculum: "Cambridge IGCSE",
    });
    expect(results.length, "kueri ini harus punya hasil di level lain").toBeGreaterThan(0);
    expect(meta.inLevel).toBe(false);
    expect(meta.offLevelFallback).toBe(true);
    expect(meta.otherLevels.length).toBeGreaterThan(0);
    for (const r of results) expect(r.level).not.toBe("IGCSE");
  });

  it("mapel DP yang katalognya sudah ada TIDAK lagi memakai topik level lain (putaran 2 #3)", () => {
    // Kebalikan dari tes di atas: sesudah katalog DP diisi, hasil untuk mapel DP
    // harus berada di level DP dan tidak perlu diberi tanda "level lain".
    const { results, meta } = searchTopicsExpanded("power", {
      subject: "Global Politics", curriculum: "IB DP",
    });
    expect(results.length).toBeGreaterThan(0);
    expect(meta.inLevel).toBe(true);
    expect(meta.offLevelFallback).toBe(false);
    for (const r of results) expect(r.level).toBe("DP");
  });

  it("meta melaporkan mapel hasil alias & level yang diinginkan", () => {
    const { meta } = searchTopicsExpanded("cell", {
      subject: "Biology (0610)", curriculum: "Cambridge IGCSE",
    });
    expect(meta.resolvedSubjects).toContain("Biology");
    expect(meta.targetLevel).toBe("IGCSE");
  });

  it("tanpa kurikulum tetap mencari (perilaku lama dipertahankan)", () => {
    const results = searchTopics("integral", { subject: "Mathematics" });
    expect(results.length).toBeGreaterThan(0);
  });

  it("kueri kosong mengembalikan hasil kosong tanpa error", () => {
    expect(searchTopics("", { subject: "Mathematics" })).toEqual([]);
    expect(searchTopicsExpanded("   ", {}).results).toEqual([]);
  });
});
