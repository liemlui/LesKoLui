export interface TopicEntry {
  subject: string;
  level: string;       // e.g. "MYP 1", "MYP 2", "MYP 3-4", "MYP 5", "DP", "IGCSE", "A Level", "AP"
  gradeLabel: string;  // e.g. "MYP 1 / Grade 6", "MYP 3-4 / Grade 8-9"
  unit: string;        // chapter / unit name from textbook
  topic: string;
  aliases?: string;    // extra search keywords
}

// Helper to create entries compactly
function mk(
  subject: string,
  level: string,
  gradeLabel: string,
  unit: string,
  topics: string[],
  aliases?: string,
): TopicEntry[] {
  return topics.map(t => ({ subject, level, gradeLabel, unit, topic: t, aliases }));
}

// ─── Normalisasi nama mata pelajaran ────────────────────────────────────────
//
// MASALAH YANG DISELESAIKAN (audit T-01): pemilih mapel menyimpan nama PERSIS
// seperti di `lib/ibSubjects.ts` — termasuk kode silabus Cambridge, mis.
// `"Mathematics (0580)"`, `"Biology (9700)"`, `"Chemistry (5070)"`. Indeks topik
// di bawah memakai nama polos (`"Mathematics"`, `"Biology"`, `"Chemistry"`).
// Tanpa penyeragaman, pencarian mapel ber-kode tidak menemukan satu pun topiknya:
// seluruh 30 mapel IGCSE, 11 O Level, 14 AS/A Level, dan sebagian AP/DP kosong.
//
// `normalizeSubject()` menyeragamkan penulisan; `SUBJECT_ALIASES` (lihat bagian
// bawah berkas) memetakan penulisan → himpunan nama mapel di indeks topik.

/** Buang diakritik: "Sosiologi" → "sosiologi", "Français" → "francais". */
function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Bentuk kanonik sebuah nama mapel — DIPAKAI UNTUK PENCARIAN, bukan untuk
 * ditampilkan:
 *   1. huruf kecil + diakritik dibuang ("Français" → "francais"),
 *   2. isi tanda kurung DIBUANG — kode silabus maupun level — sehingga
 *      "Mathematics (0580)" → "mathematics" dan "Theory of Knowledge (TOK)"
 *      → "theory of knowledge". Konsekuensinya: penulisan yang hanya berbeda di
 *      dalam tanda kurung dianggap SAMA, dan untuk varian SL/HL itu memang yang
 *      diinginkan (Math AA SL ≡ Math AA HL ≡ Math AA).
 *   3. "&" → "and" (ESS = "Environmental Systems & Societies"),
 *   4. tanda baca → spasi, lalu spasi dirapikan.
 */
export function normalizeSubject(subject: string): string {
  return stripDiacritics(subject ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")   // kode silabus / level dalam kurung
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// ─── Grade → MYP Level Mapping ──────────────────────────────────────────────

const GRADE_TO_MYP: Record<string, string> = {
  "grade 6":  "MYP 1", "myp 1": "MYP 1",
  "grade 7":  "MYP 2", "myp 2": "MYP 2",
  "grade 8":  "MYP 3-4", "myp 3": "MYP 3-4",
  "grade 9":  "MYP 3-4", "myp 4": "MYP 3-4",
  "grade 10": "MYP 5", "myp 5": "MYP 5",
  "grade 11": "DP", "grade 12": "DP", "dp": "DP",
};

const GRADE_LABELS: Record<string, string> = {
  "MYP 1":   "MYP 1 / Grade 6",
  "MYP 2":   "MYP 2 / Grade 7",
  "MYP 3-4": "MYP 3-4 / Grade 8-9",
  "MYP 5":   "MYP 5 / Grade 10",
  "DP":      "IB DP",
  "IGCSE":   "IGCSE",
  "Cambridge Lower Secondary Stage 7": "Cambridge Lower Secondary · Stage 7",
  "A Level": "A Level",
  "AP":      "AP",
  "O Level": "O Level",
  "SMP 7":   "Kelas 7 (SMP)",
  "SMP 8":   "Kelas 8 (SMP)",
  "SMP 9":   "Kelas 9 (SMP)",
  "SMA 10":  "Kelas 10 (SMA)",
  "SMA 11":  "Kelas 11 (SMA)",
  "SMA 12":  "Kelas 12 (SMA)",
};

function inferMypLevel(studentLevel?: string): string | null {
  if (!studentLevel) return null;
  const key = studentLevel.toLowerCase().trim();
  // Direct match
  if (GRADE_TO_MYP[key]) return GRADE_TO_MYP[key];
  // Try "grade X" or "myp X" pattern
  const gradeMatch = key.match(/(?:grade|myp)\s*(\d+)/);
  if (gradeMatch) {
    const num = parseInt(gradeMatch[1]);
    if (num <= 6) return "MYP 1";
    if (num === 7) return "MYP 2";
    if (num === 8 || num === 9) return "MYP 3-4";
    if (num === 10) return "MYP 5";
    return "DP";
  }
  return null;
}

/** Map kelas Kurikulum Nasional ("VII", "X", "kelas 11", "12 SMA", "7") → level topik. */
function inferNationalLevel(grade?: string): string | null {
  if (!grade) return null;
  const g = grade.toLowerCase().trim();
  const roman: Record<string, number> = { vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };
  let n: number | null = null;
  if (roman[g]) n = roman[g];
  else {
    const m = g.match(/(?:kelas\s*)?(\d{1,2})/);
    if (m) n = parseInt(m[1]);
  }
  if (n == null) return null;
  if (n >= 7 && n <= 9) return `SMP ${n}`;
  if (n >= 10 && n <= 12) return `SMA ${n}`;
  return null;
}

function inferLowerSecondaryLevel(grade?: string): string | null {
  if (!grade?.trim()) return null;
  const value = grade.toLowerCase().trim();
  const match = value.match(/(?:stage|grade|year)\s*(\d{1,2})\b/) ?? value.match(/^(\d{1,2})$/);
  if (!match) return "";
  const stage = Number(match[1]);
  return stage >= 7 && stage <= 9 ? `Cambridge Lower Secondary Stage ${stage}` : "";
}

/** Predicate hard-filter: topik level mana yang valid untuk kurikulum tertentu.
 *
 *  PENTING (audit P0): filter level TIDAK boleh menumpang pada nama mapel, dan
 *  nama mapel TIDAK boleh dipakai sebagai jembatan antar-kurikulum. Sebelum
 *  perbaikan, `"Matematika"` dipetakan ke grup `Mathematics` sehingga himpunan
 *  aliasnya memuat entri MYP 1 — dan murid Nasional mendapat topik
 *  "Mathematics · MYP 1" karena hard-filter hanya menyaring MYP-family.
 *  Karena itu MYP-family kini DITOLAK secara eksplisit, bukan sekadar "bukan
 *  level saya". */
function curriculumLevelFilter(curriculum?: string, grade?: string): ((level: string) => boolean) | null {
  const lv = (l: string) => l.toLowerCase();
  const isMypFamily = (l: string) => lv(l).startsWith("myp");
  switch (curriculum) {
    case "IB MYP":             return (l) => isMypFamily(l);
    case "IB DP":              return (l) => lv(l) === "dp";
    case "Cambridge Lower Secondary": {
      const target = inferLowerSecondaryLevel(grade);
      return (l) => {
        const level = lv(l);
        return level.startsWith("cambridge lower secondary stage ")
          && (target === null || level === target.toLowerCase());
      };
    }
    case "Cambridge IGCSE":    return (l) => lv(l) === "igcse" && !isMypFamily(l);
    case "Cambridge O Level":  return (l) => lv(l).startsWith("o level");
    case "Cambridge AS Level":
    case "Cambridge A Level":  return (l) => lv(l).startsWith("a level");
    case "AP":                 return (l) => lv(l) === "ap";
    case "National":           return (l) => { const x = lv(l); return (x.startsWith("smp") || x.startsWith("sma")) && !isMypFamily(l); };
    default:                   return null; // Custom / tanpa kurikulum → tampilkan semua
  }
}

/** Level target murid (untuk bonus relevansi), dari kurikulum + grade. */
function targetLevelFor(curriculum?: string, grade?: string): string | null {
  switch (curriculum) {
    case "IB MYP":            return inferMypLevel(grade);
    case "IB DP":             return "DP";
    case "Cambridge Lower Secondary": return inferLowerSecondaryLevel(grade);
    case "Cambridge IGCSE":   return "IGCSE";
    case "Cambridge O Level": return "O Level";
    case "Cambridge AS Level":
    case "Cambridge A Level": return "A Level";
    case "AP":                return "AP";
    case "National":          return inferNationalLevel(grade);
    default:                  return null;
  }
}

function gradeLabelFromLevel(level: string): string {
  return GRADE_LABELS[level] ?? level;
}

// ─── Comprehensive topic database ────────────────────────────────────────────

// Bahasa B (DP) — lima tema resmi dari Subject Brief Language B (first
// assessment 2020) beserta recommended topics. Dipakai untuk semua mapel
// Bahasa B yang terdaftar di katalog.
const LANGUAGE_B_UNITS: Array<[string, string[]]> = [
  ["2020 — Identities", [
    "Lifestyles",
    "Health and well-being",
    "Beliefs and values",
    "Subcultures",
    "Language and identity",
  ]],
  ["2020 — Experiences", [
    "Leisure activities",
    "Holidays and travel",
    "Life stories",
    "Rites of passage",
    "Customs and traditions",
    "Migration",
  ]],
  ["2020 — Human ingenuity", [
    "Entertainment",
    "Artistic expressions",
    "Communication and media",
    "Technology",
    "Scientific innovation",
  ]],
  ["2020 — Social organization", [
    "Social relationships",
    "Community",
    "Social engagement",
    "Education",
    "The working world",
    "Law and order",
  ]],
  ["2020 — Sharing the planet", [
    "The environment",
    "Human rights",
    "Peace and conflict",
    "Equality",
    "Globalization",
    "Ethics",
    "Urban and rural environment",
  ]],
];

const LANGUAGE_B_SUBJECTS = ["English B", "French B", "Spanish B", "Mandarin B", "Bahasa Indonesia B"];

const LANGUAGE_B_TOPICS: TopicEntry[] = LANGUAGE_B_SUBJECTS.flatMap((subject) =>
  LANGUAGE_B_UNITS.flatMap(([unit, topics]) =>
    mk(subject, "DP", "IB DP", unit, topics),
  ),
);

export const IB_TOPICS: TopicEntry[] = [

  // Cambridge Lower Secondary Science (0893) Stage 7 — seluruh learning
  // objective resmi dari Curriculum Framework ( publikasi September 2020,
  // pertama diajarkan September 2021; tcm143-595685 ). Unit = enam strand
  // resmi; setiap butir = satu kode learning objective beserta teksnya.
  // Sumber dan cara verifikasi dicatat di
  // docs/kerja/SUMBER-KATALOG-LOWER-SECONDARY-SCIENCE-2026-12-15.md.
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Biology", [
    "7Bs.01 Understand that all organisms are made of cells and microorganisms are typically single celled.",
    "7Bs.02 Identify and describe the functions of cell structures (limited to cell membrane, cytoplasm, nucleus, cell wall, chloroplast, mitochondria and sap vacuole).",
    "7Bs.03 Explain how the structures of some specialised cells are related to their functions (including red blood cells, neurones, ciliated cells, root hair cells and palisade cells).",
    "7Bs.04 Describe the similarities and differences between the structures of plant and animal cells.",
    "7Bs.05 Understand that cells can be grouped together to form tissues, organs and organ systems.",
    "7Bp.01 Describe the seven characteristics of living organisms.",
    "7Bp.02 Discuss reasons for classifying viruses as living or non-living.",
    "7Bp.03 Describe a species as a group of organisms that can reproduce to produce fertile offspring.",
    "7Bp.04 Use and construct dichotomous keys to classify species and groups of related organisms.",
    "7Be.01 Know and describe the ecological role some microorganisms have as decomposers.",
    "7Be.02 Construct and interpret food chains and webs which include microorganisms as decomposers.",
  ], "living things and how they interact"),
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Chemistry", [
    "7Cm.01 Understand that all matter is made of atoms, with each different type of atom being a different element.",
    "7Cm.02 Know that the Periodic Table presents the known elements in an order.",
    "7Cm.03 Know metals and non-metals as the two main groupings of elements.",
    "7Cm.04 Describe the differences between elements, compounds and mixtures, including alloys as an example of a mixture.",
    "7Cm.05 Describe a vacuum as a space devoid of matter.",
    "7Cm.06 Describe the three states of matter as solid, liquid and gas in terms of the arrangement, separation and motion of particles.",
    "7Cm.07 Use the particle model to represent elements, compounds and mixtures.",
    "7Cp.01 Understand that all substances have chemical properties and physical properties.",
    "7Cp.02 Understand that the acidity or alkalinity of a substance is a chemical property and is measured by pH.",
    "7Cp.03 Use indicators (including Universal Indicator and litmus) to distinguish between acidic, alkaline and neutral solutions.",
    "7Cp.04 Use tests to identify hydrogen, carbon dioxide and oxygen gases.",
    "7Cp.05 Describe common differences between metals and non-metals, referring to their physical properties.",
    "7Cp.06 Understand that alloys are mixtures that have different chemical and physical properties from the constituent substances.",
    "7Cp.07 Use the particle model to explain the difference in hardness between pure metals and their alloys.",
    "7Cc.01 Identify whether a chemical reaction has taken place through observations of the loss of reactants and/or the formation of products which have different properties to the reactants (including evolving a gas, formation of a precipitate or change of colour).",
    "7Cc.02 Explain why a precipitate forms, in terms of a chemical reaction between soluble reactants forming at least one insoluble product.",
    "7Cc.03 Use the particle model to describe chemical reactions.",
    "7Cc.04 Describe neutralisation reactions in terms of change of pH.",
  ]),
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Physics", [
    "7Pf.01 Describe changes in energy that are a result of an event or process.",
    "7Pf.02 Know that energy tends to dissipate and in doing so it becomes less useful.",
    "7Pf.03 Describe gravity as a force of attraction between any two objects and describe how the size of the force is related to the masses of the objects.",
    "7Pf.04 Understand that there is no air resistance to oppose movement in a vacuum.",
    "7Ps.01 Describe the vibration of particles in a sound wave and explain why sound does not travel in a vacuum.",
    "7Ps.02 Explain echoes in terms of the reflection of sound waves.",
    "7Pe.01 Use a simple model to describe electricity as a flow of electrons around a circuit.",
    "7Pe.02 Describe electrical conductors as substances that allow electron flow and electrical insulators as substances that inhibit electron flow.",
    "7Pe.03 Know how to measure the current in series circuits.",
    "7Pe.04 Describe how adding components into a series circuit can affect the current (limited to addition of cells and lamps).",
    "7Pe.05 Use diagrams and conventional symbols to represent, make and compare circuits that include cells, switches, lamps, buzzers and ammeters.",
  ]),
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Earth and Space", [
    "7ESp.01 Describe the model of plate tectonics, in which a solid outer layer (made up of the crust and uppermost mantle) moves because of flow lower in the mantle.",
    "7ESp.02 Describe how earthquakes, volcanoes and fold mountains occur near the boundaries of tectonic plates.",
    "7ESp.03 Know that clean, dry air contains 78% nitrogen, 21% oxygen and small amounts of carbon dioxide and other gases, and this composition can change because of pollution and natural emissions.",
    "7ESc.01 Describe the water cycle (limited to evaporation, condensation, precipitation, water run-off, open water and groundwater).",
    "7ESs.01 Describe how planets form from dust and gas, which are pulled together by gravity.",
    "7ESs.02 Know that gravity is the force that holds components of the Solar System in orbit around the Sun.",
    "7ESs.03 Describe tidal forces on Earth as a consequence of the gravitational attraction between the Earth, Moon and Sun.",
    "7ESs.04 Explain how solar and lunar eclipses happen.",
  ]),
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Thinking and Working Scientifically", [
    "7TWSm.01 Describe the strengths and limitations of a model.",
    "7TWSm.02 Use symbols and formulae to represent scientific ideas.",
    "7TWSp.01 Identify whether a given hypothesis is testable.",
    "7TWSp.02 Describe how scientific hypotheses can be supported or contradicted by evidence from an enquiry.",
    "7TWSp.03 Make predictions of likely outcomes for a scientific enquiry based on scientific knowledge and understanding.",
    "7TWSp.04 Plan a range of investigations of different types, while considering variables appropriately, and recognise that not all investigations can be fair tests.",
    "7TWSp.05 Know the meaning of hazard symbols, and consider them when planning practical work.",
    "7TWSc.01 Sort, group and classify phenomena, objects, materials and organisms through testing, observation, using secondary information, and making and using keys.",
    "7TWSc.02 Decide what equipment is required to carry out an investigation or experiment and use it appropriately.",
    "7TWSc.03 Evaluate whether measurements and observations have been repeated sufficiently to be reliable.",
    "7TWSc.04 Take appropriately accurate and precise measurements, explaining why accuracy and precision are important.",
    "7TWSc.05 Carry out practical work safely.",
    "7TWSc.06 Evaluate a range of secondary information sources for their relevance and know that some sources may be biased.",
    "7TWSc.07 Collect and record sufficient observations and/or measurements in an appropriate form.",
    "7TWSa.01 Describe the accuracy of predictions, based on results, and suggest why they were or were not accurate.",
    "7TWSa.02 Describe trends and patterns in results, including identifying any anomalous results.",
    "7TWSa.03 Make conclusions by interpreting results and explain the limitations of the conclusions.",
    "7TWSa.04 Evaluate experiments and investigations, and suggest improvements, explaining any proposed changes.",
    "7TWSa.05 Present and interpret observations and measurements appropriately.",
  ]),
  ...mk("Cambridge Lower Secondary Science (0893)", "Cambridge Lower Secondary Stage 7", "Cambridge Lower Secondary · Stage 7", "Science in Context", [
    "7SIC.01 Discuss how scientific knowledge is developed through collective understanding and scrutiny over time.",
    "7SIC.02 Describe how science is applied across societies and industries, and in research.",
    "7SIC.03 Evaluate issues which involve and/or require scientific understanding.",
    "7SIC.04 Describe how people develop and use scientific understanding, as individuals and through collaboration, e.g. through peer-review.",
    "7SIC.05 Discuss how the uses of science can have a global environmental impact.",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — MYP 1 (Grade 6) — Haese & Harris MYP 1
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "1 — Ratios & Proportions: Competition and Cooperation", [
    "Rasio & perbandingan",
    "Proporsi — direct & inverse proportion",
    "Skala & peta",
    "Persentase dasar",
    "Aplikasi rasio — campuran & resep",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "2 — Probability: Games and Play", [
    "Peluang dasar & ruang sampel",
    "Peluang teoretik vs eksperimental",
    "Diagram pohon — single events",
    "Permainan & peluang",
    "Prediksi & frekuensi harapan",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "3 — Integers: Human Explorations", [
    "Bilangan bulat positif & negatif",
    "Operasi hitung bilangan bulat",
    "Garis bilangan & nilai mutlak",
    "Bilangan prima & komposit",
    "FPB & KPK",
    "Urutan operasi — BODMAS/PEMDAS",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "4 — Algebraic Expressions & Equations: Puzzles and Tricks", [
    "Variabel & konstanta",
    "Ekspresi aljabar — substitusi & simplifikasi",
    "Persamaan linear satu variabel",
    "Menyusun persamaan dari soal cerita",
    "Pola & generalisasi aljabar",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "5 — 2D & 3D Geometry: Human and Natural Landscapes", [
    "Sudut — jenis & pengukuran",
    "Garis sejajar & transversal",
    "Segitiga — klasifikasi & jumlah sudut",
    "Segi empat — sifat & jenis",
    "Keliling & luas — persegi, persegi panjang, segitiga",
    "Bangun ruang — kubus, balok, prisma",
    "Volume & luas permukaan dasar",
    "Simetri & teselasi",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "6 — Rates: Interconnectedness of Human-Made Systems", [
    "Kecepatan, jarak, waktu",
    "Laju & debit",
    "Konversi satuan",
    "Grafik laju perubahan",
    "Perbandingan harga & value for money",
  ]),
  ...mk("Mathematics", "MYP 1", "MYP 1 / Grade 6", "7 — Univariate Data: Accessing Equal Opportunities", [
    "Pengumpulan data & survei",
    "Tabel frekuensi & tally",
    "Diagram batang & pie chart",
    "Mean, median, modus, range",
    "Interpretasi data & kesimpulan",
    "Outlier sederhana",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — MYP 2 (Grade 7) — Haese & Harris MYP 2
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "1 — Number: Discoveries and Developments", [
    "Operasi bilangan — review & extend",
    "Pangkat & eksponen — hukum dasar",
    "Scientific notation / bentuk baku",
    "Akar kuadrat & pangkat tiga",
    "Bilangan rasional & irasional",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "2 — Triangles: Principles, Processes and Solutions", [
    "Teorema Pythagoras",
    "Aplikasi Pythagoras — jarak & konstruksi",
    "Segitiga sama kaki & sifat",
    "Kesebangunan segitiga",
    "Trigonometri dasar — sin, cos, tan",
    "Mencari panjang & sudut dengan trigonometri",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "3 — Linear Relationships: Impact of Human Decision-Making", [
    "Koordinat Kartesius — review",
    "Fungsi linear — y = mx + c",
    "Gradien — makna & perhitungan",
    "Menggambar grafik linear",
    "Persamaan garis dari dua titik",
    "Garis sejajar & tegak lurus",
    "Aplikasi — break-even & cost analysis",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "4 — 3D Shapes: Products, Processes and Solutions", [
    "Volume prisma & tabung",
    "Luas permukaan bangun ruang",
    "Jaring-jaring bangun ruang",
    "Proyeksi & tampilan 3D",
    "Skala & model 3D",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "5 — Bivariate Data: What It Means to Be Human", [
    "Scatter plot / diagram sebar",
    "Korelasi — positif, negatif, tidak ada",
    "Tren & garis best-fit",
    "Interpretasi data bivariat",
    "Prediksi dari scatter plot",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "6 — Geometric Transformations: Expressing Beliefs and Values", [
    "Translasi — vektor geser",
    "Refleksi — cermin x, y, & garis",
    "Rotasi — pusat & sudut",
    "Dilatasi — perbesaran & pengecilan",
    "Kombinasi transformasi",
    "Pola & desain transformasi",
  ]),
  ...mk("Mathematics", "MYP 2", "MYP 2 / Grade 7", "7 — Linear Systems: Social Entrepreneurship", [
    "Sistem persamaan linear dua variabel (SPLDV)",
    "Metode grafik — titik potong",
    "Metode substitusi & eliminasi",
    "Aplikasi sistem persamaan",
    "Pertidaksamaan linear & daerah solusi",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — MYP 3-4 (Grade 8-9) — Haese & Harris MYP 3-4
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "1 — Being Specific", [
    "Problem solving strategies",
    "Sistem bilangan — real, rasional, irasional",
    "Laws of exponents & scientific notation",
    "Units & measurement — SI, konversi",
    "Surds, roots and radicals — bentuk akar",
    "Absolute value — nilai mutlak",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "2 — Decisions, Decisions", [
    "Making generalizations — pola ke rumus",
    "Coordinate geometry — jarak & titik tengah",
    "Modelling: Linear equations & systems",
    "Gradien, intercept & bentuk persamaan garis",
    "Sistem persamaan linear — 2 & 3 variabel",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "3 — Back to the Beginning", [
    "Relations and functions — domain & range",
    "Notasi fungsi f(x)",
    "Fungsi komposisi & invers",
    "Quadratic expressions — ekspansi & faktorisasi",
    "Completing the square",
    "Representing quadratic functions — grafik parabola",
    "Vertex, sumbu simetri, intercept",
    "Solving quadratic equations — faktorisasi, rumus ABC, completing square",
    "Diskriminan & jenis akar",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "4 — Mathematically Speaking", [
    "Set operations — gabungan, irisan, komplemen",
    "Venn diagrams — 2 & 3 himpunan",
    "Probability of single events",
    "Probability of combined events — AND, OR",
    "Diagram pohon — combined events",
    "Peluang bersyarat — conditional probability",
    "Two-way tables",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "5 — Spacious Interiors", [
    "Surface area — prisma, tabung, kerucut, bola",
    "Volume — prisma, tabung, kerucut, bola, limas",
    "Geometric transformations — translasi, refleksi, rotasi, dilatasi",
    "Matriks transformasi — 2×2",
    "Komposisi transformasi",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "6 — A Whole Range of Things", [
    "Univariate statistics — review & extend",
    "Mean, median, modus — grouped & ungrouped",
    "Box plot & whisker (box-and-whisker)",
    "Interquartile range (IQR)",
    "Standard deviation & variance",
    "Quantifying data — dispersi & distribusi",
    "Histograms — equal & unequal class widths",
    "Frequency density",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "7 — How Do They Measure Up?", [
    "The right triangle — Pythagoras & trigonometri",
    "Sin, cos, tan — extended to obtuse angles",
    "Properties of circles — busur, tali busur, juring",
    "Circle theorems 1 — sudut pusat & keliling",
    "Circle theorems 2 — segi empat siklik, tangent",
    "Panjang busur & luas juring",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "8 — What Comes Next?", [
    "Sequences — aritmatika & geometri",
    "Rumus suku ke-n — Un",
    "Deret — jumlah n suku",
    "Rearranging formulae — ubah subjek",
    "Proportion — direct & inverse",
    "Variation modelling",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "9 — So, What Do You Think?", [
    "Sampling techniques — random, stratified, convenience",
    "Bias dalam sampling",
    "Bivariate data — scatter plot & korelasi",
    "Line of best fit — by eye & least squares",
    "Persamaan regresi linear",
    "Koefisien korelasi — Pearson r",
    "Interpolasi & ekstrapolasi",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — MYP 5 / DP Intro
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "MYP 5", "MYP 5 / Grade 10", "Algebra Extensions", [
    "Fungsi kuadrat — vertex form & analisis",
    "Pertidaksamaan kuadrat",
    "Fungsi eksponensial & pertumbuhan",
    "Fungsi logaritma",
    "Polinomial & faktor teorema",
    "Binomial expansion — Pascal & nCr",
    "Partial fractions",
  ]),
  ...mk("Mathematics", "MYP 5", "MYP 5 / Grade 10", "Trigonometry & Geometry Extensions", [
    "Trigonometri — sudut di semua kuadran",
    "Identitas trigonometri dasar",
    "Aturan sinus & cosinus",
    "Grafik fungsi sin, cos, tan",
    "Persamaan trigonometri",
    "Vektor 2D — operasi & aplikasi",
    "Dot product",
  ]),
  ...mk("Mathematics", "MYP 5", "MYP 5 / Grade 10", "Calculus Intro", [
    "Limit & kontinuitas",
    "Turunan — first principles",
    "Aturan turunan — power, product, quotient, chain",
    "Aplikasi turunan — gradien & garis singgung",
    "Nilai stasioner — maksimum & minimum",
    "Optimisasi",
    "Integral — antiturunan",
    "Integral tertentu & luas area",
  ]),
  ...mk("Mathematics", "MYP 5", "MYP 5 / Grade 10", "Statistics & Probability Extensions", [
    "Distribusi normal — z-score",
    "Distribusi binomial",
    "Uji hipotesis — chi-squared",
    "Peluang majemuk — conditional & Bayes",
    "Diagram Venn — advanced",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — IB DP
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "DP", "IB DP", "Calculus", [
    "Limit & kontinuitas — epsilon-delta",
    "Turunan — first principles & rules",
    "Aturan turunan — product, quotient, chain, implicit",
    "Turunan fungsi trigonometri",
    "Turunan fungsi eksponensial & logaritma",
    "Nilai stasioner & titik balik",
    "Optimisasi — maks & min terapan",
    "Related rates",
    "Integral — antiturunan dasar",
    "Integral tertentu & Fundamental Theorem of Calculus",
    "Integrasi — substitusi, parsial",
    "Luas area & volume revolusi",
    "Persamaan diferensial — separable",
    "Persamaan diferensial — linear orde 1, integrating factor",
    "Slope fields & Euler method",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Functions & Equations", [
    "Fungsi komposisi & invers — formal",
    "Transformasi grafik — f(x+a), f(ax), af(x)",
    "Fungsi kuadrat — diskriminan & analisis",
    "Fungsi eksponensial & logaritma",
    "Fungsi rasional & asimtot",
    "Persamaan & pertidaksamaan modulus",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Trigonometry", [
    "Radian & arc length",
    "Identitas trigonometri — Pythagoras, sudut ganda",
    "Grafik fungsi trigonometri",
    "Persamaan trigonometri — general solution",
    "Aturan sinus & cosinus — extended",
    "Vectors — 2D & 3D",
    "Dot product, cross product",
    "Persamaan garis & bidang vektor",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Statistics & Probability", [
    "Distribusi normal — z-score, inverse normal",
    "Distribusi binomial — syarat & aplikasi",
    "Distribusi Poisson",
    "Central Limit Theorem",
    "Confidence intervals",
    "Uji hipotesis — one-tailed & two-tailed",
    "Chi-squared — goodness of fit & independence",
    "Peluang — conditional, Bayes' theorem",
    "Distribusi kontinu — probability density function",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Complex Numbers (HL)", [
    "Bilangan kompleks — a + bi",
    "Argand diagram & modulus",
    "De Moivre's theorem",
    "Euler form",
    "Akar kompleks — persamaan polinomial",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Proofs & Series (HL)", [
    "Proof by induction",
    "Barisan & deret — konvergensi",
    "Maclaurin series",
    "L'Hôpital's rule",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATHEMATICS — IGCSE (backward-compatible aliases)
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics", "IGCSE", "IGCSE", "Number", [
    "Bilangan bulat, desimal & pecahan",
    "Faktor & kelipatan — FPB, KPK",
    "Perbandingan & proporsi",
    "Persentase — profit & loss, simple & compound interest",
    "Eksponen & akar — laws of indices",
    "Standard form / scientific notation",
    "Surds — bentuk akar & rasionalisasi",
  ]),
  ...mk("Mathematics", "IGCSE", "IGCSE", "Algebra", [
    "Ekspresi aljabar — ekspansi & faktorisasi",
    "Persamaan linear & SPLDV",
    "Persamaan kuadrat — faktorisasi, rumus ABC, completing square",
    "Pertidaksamaan — linear & kuadrat",
    "Barisan — aritmatika & geometri",
    "Binomial expansion — nCr",
    "Direct & inverse proportion",
    "Rumus — rearranging & substitution",
  ]),
  ...mk("Mathematics", "IGCSE", "IGCSE", "Functions", [
    "Notasi fungsi f(x)",
    "Fungsi linear, kuadrat, kubik, resiprokal",
    "Grafik fungsi & transformasi",
    "Fungsi invers & komposisi",
    "Fungsi eksponensial — growth & decay",
  ]),
  ...mk("Mathematics", "IGCSE", "IGCSE", "Geometry & Trigonometry", [
    "Sudut & garis — properties",
    "Segitiga — kongruensi & kesebangunan",
    "Teorema Pythagoras — 2D & 3D",
    "Trigonometri — sin, cos, tan, aplikasi",
    "Aturan sinus & cosinus",
    "Lingkaran — teorema, busur, juring",
    "Bangun ruang — volume & luas permukaan",
    "Vektor — 2D, operasi & geometri",
    "Transformasi — translasi, refleksi, rotasi, dilatasi",
  ]),
  ...mk("Mathematics", "IGCSE", "IGCSE", "Statistics & Probability", [
    "Mean, median, modus — grouped & ungrouped",
    "Box plot & IQR",
    "Histogram & frequency density",
    "Scatter plot & line of best fit",
    "Peluang — dasar & combined events",
    "Diagram pohon — probability",
    "Conditional probability",
    "Cumulative frequency & quartiles",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATH / MATEMATIKA ALIASES (backward compatible)
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Math", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Persamaan Linear", [
    "Persamaan linear & SPLDV",
    "Pertidaksamaan linear",
    "Gradien & persamaan garis",
  ], "matematika"),
  ...mk("Math", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Fungsi Kuadrat", [
    "Fungsi kuadrat — grafik parabola",
    "Persamaan kuadrat — faktorisasi, rumus ABC",
    "Diskriminan & jenis akar",
  ], "matematika persamaan kuadrat"),
  ...mk("Math", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Geometri", [
    "Teorema Pythagoras",
    "Lingkaran — teorema sudut",
    "Kesebangunan & kongruensi",
    "Transformasi geometri",
  ], "matematika bangun datar"),
  ...mk("Math", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Statistika", [
    "Mean, median, modus",
    "Standar deviasi",
    "Box plot & histogram",
    "Scatter plot & korelasi",
  ], "matematika data statistik"),

  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Aljabar", [
    "Persamaan linear & SPLDV — metode eliminasi substitusi",
    "Persamaan kuadrat — tiga metode",
    "Fungsi — notasi, domain, range, grafik",
    "Barisan & deret — aritmatika, geometri",
    "Eksponen & logaritma",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Geometri & Trigonometri", [
    "Teorema Pythagoras & aplikasi",
    "Lingkaran — teorema, busur, juring",
    "Transformasi — translasi, refleksi, rotasi, dilatasi",
    "Bangun ruang — volume & luas permukaan",
    "Trigonometri — sin cos tan, aturan sinus cosinus",
  ]),
  ...mk("Mathematics", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Statistika & Peluang", [
    "Mean, median, modus — data tunggal & kelompok",
    "Standar deviasi & variansi",
    "Peluang — dasar, majemuk, bersyarat",
    "Distribusi binomial & normal",
    "Scatter plot & regresi linear",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Kalkulus", [
    "Limit fungsi",
    "Turunan — aturan dasar, rantai, product, quotient",
    "Aplikasi turunan — stasioner, optimasi, related rates",
    "Integral tak tentu & tertentu",
    "Integrasi — substitusi, parsial",
    "Aplikasi integral — luas area & volume revolusi",
    "Persamaan diferensial",
  ]),
  ...mk("Mathematics", "DP", "IB DP", "Statistika Lanjut", [
    "Distribusi normal & binomial",
    "Confidence intervals",
    "Uji hipotesis — z-test, t-test, chi-squared",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // MATH AA / MATH AI — DP specific
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Math AA HL", "DP", "IB DP", "1 — Algebra", [
    "Sequences — arithmetic, geometric, sigma notation",
    "Exponents and logarithms — laws, equations",
    "Binomial expansion — Pascal triangle, nCr formula",
    "Proof by induction",
    "Complex numbers — Cartesian form, polar form, De Moivre theorem, nth roots",
    "System of linear equations — row reduction, solutions",
    "Partial fractions"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "2 — Functions", [
    "Types of functions — linear, quadratic, rational, asymptotes",
    "Special functions — absolute value, signum, floor/ceiling",
    "Rearranging functions — inverse, composite, transformations",
    "Polynomial long division",
    "Factor and remainder theorem",
    "Fundamental theorem of algebra",
    "Sums and products of roots — Vieta formulas"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "3 — Vectors", [
    "Working with vectors — magnitude, unit vectors",
    "Equations of lines — vector, parametric, Cartesian",
    "Dot product — angle between vectors",
    "Cross product — area, torque (HL)",
    "Equation of a plane (HL)",
    "Angles between lines and planes (HL)"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "4 — Trigonometry and Circular Functions", [
    "Basic trigonometry — radians, degrees, unit circle",
    "Circular functions — sin, cos, tan graphs and transformations",
    "Trigonometric identities — Pythagorean, double angle, sum/difference",
    "Inverse and reciprocal trig functions — arcsin, arccos, arctan, sec, csc, cot (HL)"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "5 — Differentiation", [
    "Limits and L Hopital rule (HL)",
    "Derivation from first principles",
    "Polynomial differentiation — power, product, quotient, chain rules",
    "Derivatives of alternative functions — trig, exp, log",
    "Implicit differentiation (HL)",
    "Tangent and normal equations",
    "Turning points — maxima, minima, inflection",
    "Sketching graphs — first/second derivative tests",
    "Applications — kinematics, optimization, related rates",
    "Maclaurin series — expansion and approximation (HL)"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "6 — Integration", [
    "Indefinite integral — antiderivatives, +C",
    "Definite integral — fundamental theorem, evaluation",
    "Area between curves",
    "Volume of revolution — disk/washer method",
    "Ordinary differential equations — separation of variables, substitution (HL)",
    "Integrating factor and Euler method (HL)"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "7 — Probability", [
    "Single events — Venn diagrams, set notation",
    "Multiple events — tree diagrams, conditional probability",
    "Distributions — binomial, normal, continuous (HL)",
    "Bayes theorem (HL)"
  ]),

  ...mk("Math AA HL", "DP", "IB DP", "8 — Statistics", [
    "Descriptive statistics — mean, median, mode, std dev",
    "Sampling techniques — random, stratified, systematic",
    "Statistical graphs — histograms, box plots, cumulative frequency",
    "Bivariate statistics — scatter plots, correlation, regression"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "1 — Algebra", [
    "Sequences — arithmetic, geometric, sigma notation",
    "Exponents and logarithms — laws and equations",
    "Binomial expansion — Pascal triangle, nCr formula"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "2 — Functions", [
    "Types of functions — linear, quadratic, asymptotes, exponential, logarithmic",
    "Rearranging functions — inverse, composite, transformations",
    "Intersection of functions — solving graphically and algebraically"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "3 — Trigonometry and Circular Functions", [
    "Basic trigonometry — right triangles, unit circle, radians",
    "Circular functions — sin, cos, tan graphs, amplitude, period",
    "Trigonometric identities — Pythagorean, double angle"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "4 — Differentiation", [
    "Polynomial differentiation — power, product, quotient, chain rules",
    "Tangent and normal equations",
    "Turning points — maxima, minima, inflection",
    "Sketching graphs — using derivatives",
    "Applications — kinematics, optimization"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "5 — Integration", [
    "Indefinite integral — antiderivatives",
    "Definite integral — fundamental theorem",
    "Area between curves"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "6 — Probability", [
    "Single events — Venn diagrams, set notation",
    "Multiple events — tree diagrams",
    "Distributions — binomial and normal distributions"
  ]),

  ...mk("Math AA SL", "DP", "IB DP", "7 — Statistics", [
    "Descriptive statistics — mean, median, mode, std dev",
    "Sampling techniques",
    "Statistical graphs — histograms, box plots",
    "Bivariate statistics — scatter plots, correlation, regression"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "1 — Number and Algebra", [
    "Approximation and rounding — significant figures, decimal places",
    "Standard form — scientific notation",
    "Sets — notation, operations, Venn diagrams",
    "Exponents and logarithms",
    "Sequences and series — arithmetic, geometric, sigma notation",
    "Finance — simple interest, compound interest, annuities, amortization",
    "Estimation and error — absolute and relative error",
    "Simultaneous equations",
    "Matrices — operations, inverses, eigenvalues/eigenvectors (HL)",
    "Graph theory — trees, paths, Kruskal, Dijkstra (HL)"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "2 — Functions", [
    "Basic concepts — domain, range, inverse functions",
    "Linear models — y = mx + c, interpolation",
    "Quadratic models — vertex form, optimization",
    "Polynomials and cubic models",
    "Exponential models — growth and decay, logistic",
    "Sinusoidal models — amplitude, period, phase shift"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "3 — Geometry and Trigonometry", [
    "Lengths, areas, volumes — 2D and 3D shapes",
    "Right-angled triangles — Pythagoras, basic trig",
    "Non-right-angled triangles — sine rule, cosine rule, area formulas",
    "Circles — arcs, sectors, segments",
    "Voronoi diagrams — construction, nearest neighbour"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "4 — Calculus", [
    "Differentiation — polynomials, tangent/normal, turning points, optimization",
    "Integration — indefinite, definite, trapezoidal rule",
    "Kinematics — displacement, velocity, acceleration",
    "Differential equations — separable, slope fields (HL)"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "5 — Probability", [
    "Single events — Venn diagrams, sample space",
    "Multiple events — tree diagrams, conditional probability",
    "Probability distributions — binomial, normal, Poisson (HL)"
  ]),

  ...mk("Math AI HL", "DP", "IB DP", "6 — Statistics", [
    "Descriptive statistics — mean, median, mode, std dev, IQR",
    "Sampling techniques — random, stratified, systematic",
    "Statistical graphs — histograms, box plots, cumulative frequency",
    "Bivariate statistics — Pearson correlation, Spearman rank",
    "Chi-squared test — goodness of fit, independence",
    "T-test — one-sample, two-sample",
    "Confidence intervals and hypothesis testing (HL)",
    "Regression — linear and non-linear (HL)"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "1 — Number and Algebra", [
    "Approximation and rounding",
    "Standard form",
    "Sets — operations and Venn diagrams",
    "Exponents and logarithms",
    "Sequences and series — arithmetic, geometric, sigma notation",
    "Finance — simple interest, compound interest, annuities",
    "Estimation and error",
    "Simultaneous equations"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "2 — Functions", [
    "Basic concepts — domain, range, inverse functions",
    "Linear models",
    "Quadratic models",
    "Polynomials",
    "Exponential models — growth and decay",
    "Sinusoidal models"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "3 — Geometry and Trigonometry", [
    "Lengths, areas, volumes",
    "Right-angled triangles — Pythagoras, trig ratios",
    "Non-right-angled triangles — sine/cosine rules, area",
    "Circles — arcs, sectors",
    "Voronoi diagrams — construction and interpretation"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "4 — Calculus", [
    "Differentiation — polynomials, tangent/normal, turning points, optimization",
    "Integration — indefinite, definite, trapezoidal rule"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "5 — Probability", [
    "Single events — Venn diagrams",
    "Multiple events — tree diagrams",
    "Probability distributions — binomial, normal"
  ]),

  ...mk("Math AI SL", "DP", "IB DP", "6 — Statistics", [
    "Descriptive statistics — mean, median, mode, std dev, IQR",
    "Sampling techniques",
    "Statistical graphs — histograms, box plots",
    "Bivariate statistics — Pearson correlation, Spearman rank",
    "Chi-squared test — goodness of fit, independence",
    "T-test — one-sample, two-sample"
  ]),


  // ═══════════════════════════════════════════════════════════════════════════
  // SCIENCES — MYP 1-5
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Sciences", "MYP 1", "MYP 1 / Grade 6", "Biology MYP 1", [
    "Sel — struktur dasar & fungsi",
    "Klasifikasi makhluk hidup — 5 kingdom",
    "Ekosistem — rantai & jaring makanan",
    "Adaptasi & habitat",
    "Reproduksi tumbuhan & hewan dasar",
  ]),
  ...mk("Sciences", "MYP 1", "MYP 1 / Grade 6", "Chemistry MYP 1", [
    "Materi & wujud zat — padat, cair, gas",
    "Perubahan fisika & kimia",
    "Campuran & pemisahan — filtrasi, distilasi",
    "Atom & unsur dasar",
    "Asam & basa — indikator sederhana",
  ]),
  ...mk("Sciences", "MYP 1", "MYP 1 / Grade 6", "Physics MYP 1", [
    "Besaran & satuan SI",
    "Gaya & gerak — GLB, GLBB",
    "Energi — bentuk & transformasi",
    "Rangkaian listrik sederhana",
    "Cahaya & pembentukan bayangan",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Biology MYP 3-4", [
    "Sel — prokariot & eukariot",
    "Transport membran — difusi, osmosis, transport aktif",
    "Enzim — sifat & faktor",
    "Fotosintesis & respirasi seluler",
    "Genetika — DNA, gen, kromosom, pewarisan Mendel",
    "Evolusi & seleksi alam",
    "Ekologi — populasi, komunitas, ekosistem",
    "Sistem tubuh manusia — pencernaan, sirkulasi, saraf",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Chemistry MYP 3-4", [
    "Struktur atom — proton, neutron, elektron, isotop",
    "Tabel periodik — golongan & periode, tren",
    "Ikatan kimia — ionik, kovalen, logam",
    "Stoikiometri — mol, massa molar, persamaan reaksi",
    "Reaksi kimia — jenis & penyetaraan",
    "Asam, basa & pH",
    "Laju reaksi — faktor & katalis",
    "Kimia karbon — hidrokarbon & polimer dasar",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Physics MYP 3-4", [
    "Kinematika — GLB, GLBB, gerak parabola",
    "Hukum Newton I, II, III",
    "Energi — kinetik, potensial, hukum kekekalan",
    "Termodinamika — suhu, kalor, perpindahan",
    "Gelombang — bunyi & cahaya",
    "Listrik — hukum Ohm, rangkaian seri & paralel",
    "Magnet & elektromagnetisme",
    "Fisika nuklir — radioaktivitas dasar",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // BIOLOGY
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Biology", "IGCSE", "IGCSE", "Cell Biology", [
    "Struktur sel prokariot & eukariot",
    "Organel sel & fungsinya",
    "Transport membran — difusi, osmosis, transport aktif",
    "Pembelahan sel — mitosis & meiosis",
  ]),
  ...mk("Biology", "IGCSE", "IGCSE", "Biochemistry & Enzymes", [
    "Karbohidrat, lipid, protein — struktur & fungsi",
    "Enzim — cara kerja, faktor suhu & pH",
    "ATP & respirasi seluler — aerobik & anaerobik",
  ]),
  ...mk("Biology", "IGCSE", "IGCSE", "Genetics & Evolution", [
    "DNA — struktur & replikasi",
    "Transkripsi & translasi",
    "Hukum Mendel — monohibrida & dihibrida",
    "Mutasi & variasi genetik",
    "Seleksi alam & spesiasi",
    "Bioteknologi — PCR, GM crops",
  ]),
  ...mk("Biology", "IGCSE", "IGCSE", "Ecology", [
    "Rantai & jaring makanan",
    "Piramida ekologi",
    "Siklus karbon & nitrogen",
    "Dinamika populasi",
    "Konservasi & biodiversitas",
  ]),
  ...mk("Biology", "IGCSE", "IGCSE", "Plant Biology", [
    "Fotosintesis — light & dark reactions",
    "Transpirasi & transport xilem-floem",
    "Hormon tumbuhan",
  ]),
  ...mk("Biology", "IGCSE", "IGCSE", "Human Physiology", [
    "Sistem pencernaan",
    "Sistem sirkulasi — jantung & pembuluh",
    "Sistem respirasi — paru & pertukaran gas",
    "Sistem ekskresi — ginjal",
    "Sistem saraf — neuron & sinapsis",
    "Sistem endokrin & reproduksi",
    "Sistem imun — antibodi & vaksin",
  ]),
  ...mk("Biology", "DP", "IB DP", "1 — Cell Biology", [
    "Cell theory — principles and evidence",
    "Cells and membrane transport — eukaryotic vs prokaryotic",
    "Membrane structure — fluid mosaic model",
    "Transport — diffusion, osmosis, active transport, osmolarity",
    "Origin of cells — endosymbiotic theory",
    "Cell division — cell cycle, mitosis, cytokinesis"
  ]),

  ...mk("Biology", "DP", "IB DP", "2 — Molecular Biology", [
    "Molecules to metabolism — anabolism and catabolism",
    "Water — properties and biological significance",
    "Carbohydrates and lipids — structure and function",
    "Proteins — amino acids, levels of structure, denaturation",
    "Enzymes — mechanism, factors (pH, temp, substrate), inhibition",
    "Structure of DNA and RNA — nucleotides, double helix",
    "DNA replication — semi-conservative, enzymes",
    "Transcription — mRNA synthesis",
    "Translation — ribosomes, tRNA, genetic code",
    "Cell respiration — glycolysis, Krebs cycle, ETC",
    "Photosynthesis — light reactions, Calvin cycle"
  ]),

  ...mk("Biology", "DP", "IB DP", "3 — Genetics", [
    "Genes and chromosomes — loci, alleles, karyotyping",
    "Meiosis — crossing over, independent assortment",
    "Inheritance — monohybrid, dihybrid, sex-linked",
    "Genetic modifications and biotechnology — PCR, GMO, CRISPR",
    "Gene pools and speciation — Hardy-Weinberg (HL)"
  ]),

  ...mk("Biology", "DP", "IB DP", "4 — Ecology", [
    "Species, communities and ecosystems — definitions",
    "Energy flow — food chains, pyramids of energy",
    "Carbon cycling — pools and fluxes",
    "Climate change — greenhouse effect, impacts"
  ]),

  ...mk("Biology", "DP", "IB DP", "5 — Evolution and Biodiversity", [
    "Evidence of evolution — fossils, homologous structures",
    "Natural selection — variation, adaptation, selection pressure",
    "Classification of biodiversity — domains, kingdoms, phyla",
    "Cladistics — clades, cladograms, parsimony"
  ]),

  ...mk("Biology", "DP", "IB DP", "6 — Human Physiology", [
    "Digestion and absorption — enzymes, villi, absorption",
    "The blood system — heart, vessels, cardiac cycle",
    "Defence against infectious diseases — innate and adaptive immunity",
    "Gas exchange — ventilation, alveoli, hemoglobin",
    "Neurons and synapses — action potential, neurotransmitters",
    "Hormones and homeostasis — feedback loops, glucose regulation",
    "Reproduction — gametes, fertilization, IVF"
  ]),

  ...mk("Biology", "DP", "IB DP", "7 — Nucleic Acids (HL)", [
    "DNA structure and replication — detailed enzymes, Okazaki fragments",
    "Transcription and gene expression — promoters, transcription factors, epigenetics",
    "Translation — ribosome structure, initiation, elongation, termination"
  ]),

  ...mk("Biology", "DP", "IB DP", "8 — Metabolism, Cell Respiration and Photosynthesis (HL)", [
    "Metabolism — enzyme kinetics, competitive/non-competitive inhibition",
    "Cell respiration — detailed glycolysis, link reaction, Krebs, ETC, chemiosmosis",
    "Photosynthesis — detailed light reactions, photophosphorylation, Calvin cycle"
  ]),

  ...mk("Biology", "DP", "IB DP", "9 — Plant Biology (HL)", [
    "Transport in xylem — transpiration pull, cohesion-tension",
    "Transport in phloem — translocation, pressure-flow",
    "Reproduction of flowering plants — pollination, fertilization, seed dispersal",
    "Growth in plants — meristems, auxin, phototropism"
  ]),

  ...mk("Biology", "DP", "IB DP", "10 — Animal Physiology (HL)", [
    "Antibody production and vaccination — monoclonal antibodies, immunity",
    "Movement — muscle contraction (sliding filament theory), skeleton",
    "Kidneys and osmoregulation — nephron, ultrafiltration, ADH",
    "Reproduction — spermatogenesis, oogenesis, hormones"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // CHEMISTRY
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Chemistry", "IGCSE", "IGCSE", "Atomic Structure & Periodic Table", [
    "Model atom — Thomson, Rutherford, Bohr",
    "Proton, neutron, elektron & isotop",
    "Konfigurasi elektron",
    "Tabel periodik — tren & golongan",
    "Logam alkali, halogen, gas mulia",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Stoichiometry", [
    "Konsep mol & massa molar",
    "Rumus empiris & molekul",
    "Persamaan kimia setara",
    "Limiting reagent & yield",
    "Konsentrasi & titrasi",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Bonding & Structure", [
    "Ikatan ionik & kisi",
    "Ikatan kovalen & struktur Lewis",
    "Molekul polar & nonpolar",
    "Bentuk molekul — VSEPR",
    "Gaya antarmolekul — van der Waals, ikatan hidrogen",
    "Ikatan logam & sifat",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Thermochemistry & Kinetics", [
    "Entalpi — eksoterm & endoterm",
    "Hukum Hess",
    "Energi ikatan & kalorimetri",
    "Laju reaksi & faktor",
    "Teori tumbukan & energi aktivasi",
    "Katalis",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Equilibrium & Acids/Bases", [
    "Kesetimbangan dinamis — Kc",
    "Le Chatelier's principle",
    "Asam-basa — kuat & lemah",
    "pH & indikator",
    "Titrasi asam-basa",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Redox & Electrochemistry", [
    "Bilangan oksidasi",
    "Setengah reaksi redoks",
    "Sel elektrokimia",
    "Elektrolisis",
  ]),
  ...mk("Chemistry", "IGCSE", "IGCSE", "Organic Chemistry", [
    "Alkana — struktur & reaksi",
    "Alkena — adisi & polimerisasi",
    "Alkohol & asam karboksilat",
    "Ester — pembentukan & hidrolisis",
    "Polimer — adisi & kondensasi",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "1 — Quantitative Chemistry", [
    "Types and states of matter",
    "Chemical reactions",
    "Mole concept and chemical calculations",
    "Gas laws and ideal gases",
    "Chemical calculations — limiting/excess reactants"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "2 — Atomic Structure", [
    "Types of particles — proton, neutron, electron",
    "Notation — atomic number, mass number",
    "Isotopes — abundance and relative atomic mass Ar",
    "Atomic shells, subshells and orbitals",
    "Electromagnetic spectrum",
    "Ionization energies — trends and exceptions"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "3 — Periodicity", [
    "The Periodic Table — groups and periods",
    "Periodic trends — atomic radius, ionic radius",
    "Electronegativity and ionization energy trends",
    "Transition elements — properties and complexes (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "4 — Bonding", [
    "Metallic bonding and properties",
    "Ionic bonding and lattice structure",
    "Covalent bonding and Lewis structures",
    "Intermolecular forces — van der Waals, hydrogen bonding",
    "Properties of molecular compounds",
    "Molecular orbitals (HL)",
    "Hybridization — sp, sp², sp³ (HL)",
    "Ozone and oxygen — resonance structures (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "5 — Energetics", [
    "Temperature vs heat vs enthalpy",
    "Energy diagrams — exothermic and endothermic",
    "Hess law and energy cycles",
    "Energy calculations — bond enthalpies",
    "Energy cycles — Born-Haber (HL)",
    "Entropy and Gibbs free energy (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "6 — Kinetics", [
    "Collision theory and activation energy",
    "Rate equation and reaction order (HL)",
    "Arrhenius equation — temperature and rate (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "7 — Equilibrium", [
    "Dynamic equilibrium — Kc and Kp",
    "Equilibrium law expression",
    "Le Chatelier principle",
    "Equilibrium calculations — ICE tables",
    "Relation between ΔG and Kc (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "8 — Acids and Bases", [
    "Acid and base definitions — Brønsted-Lowry, Lewis",
    "Strong vs weak acids and bases",
    "pH scale and Kw",
    "Buffers — composition and action (HL)",
    "pH curves and indicators (HL)",
    "Acid deposition — causes and effects"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "9 — Redox", [
    "Oxidation states and half-reactions",
    "Reactivity series",
    "Electrochemical cells — voltaic and electrolytic",
    "Winkler method and BOD — water analysis"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "10 — Organic Chemistry", [
    "Fundamentals — functional groups, homologous series",
    "Isomers — structural and stereoisomerism",
    "Reactions — addition, substitution, oxidation, reduction",
    "Reaction mechanisms — SN1, SN2, electrophilic addition (HL)",
    "Retrosynthesis and reaction overview (HL)"
  ]),

  ...mk("Chemistry", "DP", "IB DP", "11 — Measurement and Data Processing", [
    "Graphical techniques — calibration curves, error bars",
    "Spectroscopic identification — IR, NMR, mass spectrometry"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // PHYSICS
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Physics", "IGCSE", "IGCSE", "Mechanics", [
    "Besaran & satuan SI — vektor & skalar",
    "Kinematika — GLB, GLBB, grafik gerak",
    "Hukum Newton I, II, III",
    "Gaya — normal, gesek, berat",
    "Momentum & impuls — kekekalan",
    "Tumbukan",
  ]),
  ...mk("Physics", "IGCSE", "IGCSE", "Energy & Thermal", [
    "Kerja & energi — kinetik, potensial",
    "Daya & efisiensi",
    "Suhu, kalor & kapasitas kalor",
    "Perpindahan kalor — konduksi, konveksi, radiasi",
    "Perubahan fase & kalor laten",
  ]),
  ...mk("Physics", "IGCSE", "IGCSE", "Waves & Optics", [
    "Gelombang — karakteristik",
    "Gelombang bunyi",
    "Pemantulan & pembiasan cahaya",
    "Lensa — konvergen & divergen",
    "Spektrum elektromagnetik",
  ]),
  ...mk("Physics", "IGCSE", "IGCSE", "Electricity & Magnetism", [
    "Muatan listrik & medan listrik",
    "Arus, tegangan, resistansi — hukum Ohm",
    "Rangkaian seri & paralel",
    "Daya listrik",
    "Medan magnet & elektromagnetisme",
    "Induksi elektromagnetik",
  ]),
  ...mk("Physics", "IGCSE", "IGCSE", "Nuclear & Space", [
    "Struktur atom & radioaktivitas",
    "Peluruhan alfa, beta, gamma",
    "Half-life & aplikasi",
    "Fusi & fisi nuklir",
  ]),
  ...mk("Physics", "DP", "IB DP", "1 — Measurements and Mathematical Foundations", [
    "Notation — SI units, order of magnitude, significant figures",
    "Measurements — uncertainties, error propagation, graphs",
    "Vectors — addition, subtraction, components"
  ]),

  ...mk("Physics", "DP", "IB DP", "2 — Mechanics", [
    "Motion — equations of motion (SUVAT), motion graphs, projectile motion, fluid resistance",
    "Forces — Newton laws, free-body diagrams, friction",
    "Work, energy and power — kinetic, potential, conservation",
    "Momentum and impulse — conservation, elastic and inelastic collisions"
  ]),

  ...mk("Physics", "DP", "IB DP", "3 — Thermal Physics", [
    "Thermal concepts — temperature, heat, internal energy, mole",
    "Phase transitions — latent heat, phase diagrams",
    "Kinetic model of an ideal gas — pressure, temperature, gas laws"
  ]),

  ...mk("Physics", "DP", "IB DP", "4 — Oscillations and Waves", [
    "Oscillations — simple harmonic motion, energy in SHM (HL)",
    "Travelling waves — transverse, longitudinal, speed, frequency, wavelength",
    "Wave characteristics — reflection, refraction, diffraction, polarization",
    "Interference — Young double-slit, thin films",
    "Standing waves — nodes, antinodes, harmonics"
  ]),

  ...mk("Physics", "DP", "IB DP", "5 — Electricity and Magnetism", [
    "Electric fields — Coulomb law, field lines, potential",
    "Resistance — Ohm law, resistivity, series/parallel circuits",
    "Cells — EMF, internal resistance",
    "Magnetic effects of electric currents — right-hand rules, solenoids",
    "Movement of charged particles in magnetic fields — mass spectrometer",
    "Electromagnetic induction — Faraday law, Lenz law (HL)",
    "Capacitors — capacitance, RC circuits (HL)",
    "Power generation and transmission — AC vs DC, transformers (HL)"
  ]),

  ...mk("Physics", "DP", "IB DP", "6 — Circular Motion and Gravitation", [
    "Circular motion — centripetal force and acceleration",
    "Gravitation — Newton law, gravitational field, orbits"
  ]),

  ...mk("Physics", "DP", "IB DP", "7 — Atomic and Nuclear Physics", [
    "Atomic structure — Rutherford, Bohr models, energy levels",
    "Nuclear structure — nucleons, binding energy, mass defect",
    "Radioactivity — alpha, beta, gamma decay, half-life",
    "Nuclear reactions — fission, fusion, chain reaction",
    "Elementary particles — quarks, leptons, standard model (HL)",
    "Interaction of matter with radiation — photoelectric effect (HL)",
    "Rutherford scattering — nuclear size estimation (HL)"
  ]),

  ...mk("Physics", "DP", "IB DP", "8 — Energy Production", [
    "Energy sources — fossil fuels, nuclear, solar, hydroelectric, wind",
    "Thermal energy transfer — conduction, convection, radiation, black body"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // ECONOMICS
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Economics", "IGCSE", "IGCSE", "Basic Economic Problem", [
    "Scarcity & choice",
    "Opportunity cost",
    "Factors of production",
    "PPC — Production Possibility Curve",
  ]),
  ...mk("Economics", "IGCSE", "IGCSE", "Microeconomics", [
    "Demand & supply — hukum & kurva",
    "Price elasticity — PED, PES",
    "Market equilibrium & disequilibrium",
    "Government intervention — price ceiling/floor, tax, subsidy",
    "Market failure — externality, public goods",
    "Cost, revenue & profit",
    "Market structures — perfect competition, monopoly, oligopoly",
  ]),
  ...mk("Economics", "IGCSE", "IGCSE", "Macroeconomics", [
    "GDP — perhitungan & interpretasi",
    "Inflasi — CPI, penyebab, dampak",
    "Pengangguran — jenis & dampak",
    "Pertumbuhan ekonomi",
    "Fiscal policy — tax & government spending",
    "Monetary policy — interest rate & money supply",
    "Supply-side policy",
  ]),
  ...mk("Economics", "IGCSE", "IGCSE", "International Economics", [
    "Perdagangan internasional — comparative advantage",
    "Neraca pembayaran — current account",
    "Exchange rate — floating & fixed",
    "Globalisasi & proteksionisme",
    "WTO, IMF, World Bank",
  ]),
  ...mk("Economics", "DP", "IB DP", "1 — Introduction to Economics", [
    "Foundations of economics — scarcity, choice, opportunity cost",
    "Economic approach to the world — positive vs normative",
    "Structure of the IB Economics course"
  ]),

  ...mk("Economics", "DP", "IB DP", "2 — Microeconomics", [
    "Demand and supply — law of demand/supply, equilibrium, market efficiency",
    "Elasticities — PED, PES, YED, XED",
    "Critique of maximizing behavior — rational choice vs behavioral",
    "Externalities — MPC, MPB, MSC, MSB, production/consumption externalities",
    "Other sources of market failure — public goods, asymmetric information",
    "Government intervention — indirect taxes, subsidies, price ceilings/floors",
    "Theory of the firm — production, costs, revenues, profit, goals (HL)",
    "Market structures — perfect competition, monopoly, monopolistic competition, oligopoly (HL)"
  ]),

  ...mk("Economics", "DP", "IB DP", "3 — Macroeconomics", [
    "Overall economic activity — circular flow of income, leakages/injections",
    "Measures of economic activity — GDP, GNP/GNI, green GDP",
    "Business cycle — phases, output gaps",
    "Aggregate demand (AD) — components, shifts",
    "Aggregate supply — SRAS, LRAS (neoclassical vs Keynesian)",
    "Keynesian multiplier — MPC, MPS, spending multiplier",
    "Macroeconomic objectives — low unemployment, low inflation, growth, equity",
    "Phillips curve — short-run vs long-run",
    "Fiscal policy — government spending, taxation, automatic stabilizers",
    "Monetary policy — interest rates, money supply, quantitative easing",
    "Supply-side policies — interventionist vs market-based"
  ]),

  ...mk("Economics", "DP", "IB DP", "4 — The Global Economy", [
    "Free trade — absolute and comparative advantage, WTO",
    "Trade protectionism — tariffs, subsidies, quotas, administrative barriers",
    "Economic integration — free trade areas, customs unions, monetary unions",
    "Exchange rates — freely floating, fixed, managed float",
    "Balance of payments — current account, capital/financial account",
    "Sustainable development — SDGs, environmental sustainability",
    "Measuring development — GDP/capita, HDI, GII, MPI",
    "Contributions and barriers to development — trade, aid, debt, corruption",
    "Evaluation of development policies — market-led vs interventionist"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // BUSINESS MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Business Management", "IGCSE", "IGCSE", "Business Basics", [
    "Types of business — sole trader, partnership, corporation",
    "Business objectives & stakeholders",
    "Entrepreneurship & business plan",
    "External environment — PESTLE",
  ]),
  ...mk("Business Management", "IGCSE", "IGCSE", "Marketing", [
    "Market research — primary & secondary",
    "Marketing mix — 4Ps (product, price, place, promotion)",
    "Market segmentation & targeting",
    "Branding & positioning",
  ]),
  ...mk("Business Management", "IGCSE", "IGCSE", "Finance & Accounting", [
    "Sources of finance",
    "Cash flow forecasting",
    "Income statement & balance sheet",
    "Ratio analysis — profitability, liquidity",
    "Break-even analysis",
    "Budgeting",
  ]),
  ...mk("Business Management", "IGCSE", "IGCSE", "Operations & HR", [
    "Production methods — job, batch, flow",
    "Quality management — TQM, QA, QC",
    "Supply chain & inventory",
    "Recruitment & training",
    "Motivation theories — Maslow, Herzberg",
    "Organizational structure",
  ]),
  ...mk("Business Management", "DP", "IB DP", "1 — Business Organisation and Environment", [
    "Introduction to business and management — role, sectors, entrepreneurship",
    "Types of organisations — sole trader, partnership, private/public limited companies, social enterprises",
    "Organisational objectives — mission, vision, SMART objectives, CSR",
    "Stakeholders — internal vs external, stakeholder conflict",
    "External environment — STEEPLE analysis",
    "Growth and evolution — internal/external growth, mergers, economies of scale",
    "Organisational planning tools — decision tree, fishbone diagram, force-field analysis, Gantt chart"
  ]),

  ...mk("Business Management", "DP", "IB DP", "2 — Human Resource Management", [
    "Functions and evolution of HR — workforce planning, recruitment, appraisal",
    "Organisational structure — tall/flat, centralised/decentralised, matrix",
    "Leadership and management — autocratic, democratic, laissez-faire, situational",
    "Motivation — Taylor, Maslow, Herzberg, Adams, Pink",
    "Organisational culture — power, role, task, person",
    "Employer and employee relations — trade unions, negotiation, industrial action"
  ]),

  ...mk("Business Management", "DP", "IB DP", "3 — Accounts and Finance", [
    "Sources of finance — internal (retained profit, sale of assets), external (loans, share capital)",
    "Costs and revenues — fixed, variable, semi-variable, direct, indirect",
    "Break-even analysis — calculation, margin of safety, limitations",
    "Final accounts — income statement (P&L), balance sheet",
    "Profitability and liquidity ratio analysis — GPM, NPM, ROCE, current ratio, acid test",
    "Efficiency ratio analysis — stock turnover, debtor days, creditor days (HL)",
    "Cash flow — forecast vs statement, working capital management",
    "Investment appraisal — payback period, ARR, NPV (HL)",
    "Budgeting — variance analysis, flexible vs fixed budgets (HL)"
  ]),

  ...mk("Business Management", "DP", "IB DP", "4 — Marketing", [
    "Role of marketing — market vs product orientation, social marketing",
    "Marketing planning — segmentation, targeting, positioning (STP), USP",
    "Sales forecasting — time series analysis, moving averages (HL)",
    "Market research — primary, secondary, qualitative, quantitative, sampling",
    "The four Ps — Product (product life cycle, BCG matrix), Price, Place, Promotion",
    "Extended marketing mix — People, Process, Physical evidence (7Ps)",
    "International marketing — globalisation vs localisation, entry modes",
    "E-commerce — B2B, B2C, C2C, opportunities and threats"
  ]),

  ...mk("Business Management", "DP", "IB DP", "5 — Operations Management", [
    "Role of operations management — efficiency, quality, sustainability",
    "Production methods — job, batch, mass/flow, mass customisation, cellular",
    "Lean production and quality management — JIT, Kaizen, TQM, QA vs QC",
    "Location — quantitative and qualitative factors, offshoring, reshoring",
    "Production planning — capacity utilisation, stock control",
    "Research and development — innovation, IP protection, patents",
    "Crisis management and contingency planning — risk assessment, business continuity"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // HISTORY, GEOGRAPHY, PSYCHOLOGY — condensed
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("History", "IGCSE", "IGCSE", "IGCSE History", [
    "World War I — causes & consequences",
    "Treaty of Versailles & League of Nations",
    "World War II — key events",
    "Cold War — origins, crises, détente",
    "Decolonization & independence movements",
    "20th century international relations",
  ]),
  ...mk("History", "DP", "IB DP", "DP History", [
    "Paper 1 — source analysis (Move to Global War, Rights & Protest, etc.)",
    "Paper 2 — world history topics (Authoritarian States, Cold War, Independence)",
    "Paper 3 — regional depth (Asia & Oceania, Europe, Americas)",
    "IA — historical investigation",
  ]),

  ...mk("Geography", "IGCSE", "IGCSE", "IGCSE Geography", [
    "Population — growth, structure, migration",
    "Settlement — urbanisation, land use models",
    "Plate tectonics — earthquakes, volcanoes",
    "Weather & climate — climate zones, tropical storms",
    "Rivers & coasts — erosion, deposition, management",
    "Economic activity — industry, tourism, development",
    "Environmental risks — climate change, resource depletion",
  ]),
  ...mk("Geography", "DP", "IB DP", "1 — Changing Population", [
    "Population and economic development patterns — core and periphery",
    "Changing populations and places — migration, fertility, mortality, aging",
    "Challenges and opportunities — population policies, megacities, gentrification"
  ]),

  ...mk("Geography", "DP", "IB DP", "2 — Global Climate — Vulnerability and Resilience", [
    "Causes of global climate change — enhanced greenhouse effect, albedo, feedback loops",
    "Consequences of global climate change — sea level rise, extreme weather, biome shifts",
    "Responding to global climate change — mitigation vs adaptation, international agreements"
  ]),

  ...mk("Geography", "DP", "IB DP", "3 — Global Resource Consumption and Security", [
    "Global trends in consumption — ecological footprint, water-food-energy nexus",
    "Impacts of changing trends — resource depletion, waste, environmental degradation",
    "Resource stewardship — circular economy, sustainable development, green technology"
  ]),

  ...mk("Psychology", "DP", "IB DP", "DP Psychology", [
    "Biological approach — brain, neurotransmitters, hormones",
    "Cognitive approach — memory, thinking, bias",
    "Sociocultural approach — conformity, culture, identity",
    "Research methods — experiments, interviews, ethics",
    "Abnormal psychology — depression, anxiety, treatment",
    "IA — experimental study replication",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPUTER SCIENCE
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Computer Science", "IGCSE", "IGCSE", "Theory", [
    "Number systems — binary, hex, denary",
    "Data storage — bits, bytes, compression",
    "Logic gates & truth tables",
    "CPU — fetch-decode-execute cycle",
    "Memory — RAM, ROM, cache",
    "Input & output devices",
    "Networks — LAN, WAN, topologies, protocols",
    "Cyber security — threats & prevention",
  ]),
  ...mk("Computer Science", "IGCSE", "IGCSE", "Programming", [
    "Algorithms — sequence, selection, iteration",
    "Pseudocode & flowcharts",
    "Data types & variables",
    "Arrays & lists",
    "Functions & procedures",
    "File handling",
    "Debugging & testing",
  ]),
  ...mk("Computer Science", "DP", "IB DP", "DP Computer Science", [
    "System fundamentals — hardware, software, OS",
    "Computer organization — CPU architecture, cache, memory",
    "Networks — OSI/TCP-IP, protocols, security",
    "Computational thinking — recursion, searching, sorting",
    "Abstract data structures — stacks, queues, trees, graphs",
    "OOP — classes, inheritance, polymorphism",
    "Databases — SQL, normalization",
    "IA — programming solution",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // ADDITIONAL SUBJECTS
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Theory of Knowledge", "DP", "IB DP", "TOK", [
    "Knowledge & the knower — personal vs shared knowledge",
    "Ways of knowing (WOK) — reason, emotion, language, faith, memory",
    "Areas of knowledge (AOK) — natural sciences, history, ethics, arts",
    "TOK exhibition — objects & IA prompt",
    "TOK essay — prescribed titles, argument & counterclaim",
  ]),
  ...mk("TOK", "DP", "IB DP", "TOK", [
    "Exhibition — tiga objek & justifikasi",
    "Essay — struktur, klaim, counterclaim",
    "Core theme — knowledge & technology",
  ]),
  ...mk("Extended Essay", "DP", "IB DP", "EE", [
    "Research question — pemilihan & refinement",
    "Literature review & sumber",
    "Methodology & analisis",
    "Struktur & format EE",
    "Refleksi — RPPF & viva voce",
  ]),
  ...mk("CAS", "DP", "IB DP", "CAS", [
    "CAS project — planning & goals",
    "Reflection — learning outcomes",
    "Portfolio — evidence & documentation",
  ]),
  ...mk("ESS", "DP", "IB DP", "1 — Systems and Models", [
    "Components of systems — inputs, outputs, storages, flows",
    "Types of systems — open, closed, isolated",
    "Energy within systems — laws of thermodynamics"
  ]),

  ...mk("ESS", "DP", "IB DP", "2 — Systems in the Natural World", [
    "Flows of energy and matter — solar energy, carbon cycle, nitrogen cycle",
    "Biomes — classification, distribution, climate links",
    "Ecosystems — zonation, succession (primary and secondary)",
    "Species — definitions, biotic interactions",
    "Population changes — J-curve, S-curve, carrying capacity",
    "Biodiversity — natural changes, human impacts"
  ]),

  ...mk("ESS", "DP", "IB DP", "3 — Investigating Ecosystems", [
    "General data collection rules — sampling, quadrats, transects",
    "Measuring abiotic factors — temperature, light, pH, soil moisture",
    "Measuring biotic factors — species richness, percentage cover",
    "Collecting and identifying organisms — keys, classification",
    "Species abundance — Lincoln index (capture-mark-recapture)",
    "Species diversity — Simpson diversity index",
    "Productivity and biomass — GPP, NPP, biomass pyramids"
  ]),

  ...mk("ESS", "DP", "IB DP", "4 — Systems in the Human World", [
    "Human population dynamics — Demographic Transition Model, population pyramids",
    "Human resource use — renewable vs non-renewable, carrying capacity",
    "Pollution — point vs non-point source, solid domestic waste management"
  ]),

  ...mk("ESS", "DP", "IB DP", "5 — Humans and Their Effect on the Biotic World", [
    "Value of biodiversity — ecological, economic, ethical, aesthetic",
    "Conservation of biodiversity — in-situ vs ex-situ, protected areas, CITES"
  ]),

  ...mk("ESS", "DP", "IB DP", "6 — Water, Soil and Food Production", [
    "Water — hydrological cycle, aquatic food production, fisheries",
    "Soil — formation, degradation, conservation",
    "Terrestrial food production — agroecosystems, food miles",
    "Management strategies — sustainable agriculture, aquaculture"
  ]),

  ...mk("ESS", "DP", "IB DP", "7 — Energy and the Atmosphere", [
    "Atmosphere — ozone depletion, photochemical smog, acid deposition",
    "Energy production — fossil fuels, nuclear, renewables",
    "Energy choice and security — energy density, EROI, geopolitics"
  ]),

  ...mk("ESS", "DP", "IB DP", "8 — Climate Change and Sustainability", [
    "Climate change — enhanced greenhouse effect, feedback loops, impacts",
    "Sustainability — environmental value systems (ecocentric, anthropocentric, technocentric)",
    "Environmental indicators — ecological footprint, biocapacity",
    "Environmental Impact Assessments (EIA)"
  ]),
  ...mk("Environmental Systems & Societies", "DP", "IB DP", "1 — Systems and Models", [
    "Components of systems",
    "Types of systems — open, closed, isolated",
    "Energy within systems"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "2 — Systems in the Natural World", [
    "Flows of energy and matter — carbon/nitrogen cycles",
    "Biomes and ecosystems — zonation, succession",
    "Species and populations",
    "Biodiversity"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "3 — Investigating Ecosystems", [
    "Data collection — quadrats, transects",
    "Abiotic and biotic factors",
    "Species abundance — Lincoln index, Simpson index",
    "Productivity — GPP, NPP"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "4 — Systems in the Human World", [
    "Human population dynamics — DTM, population pyramids",
    "Resource use and pollution — solid waste"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "5 — Biodiversity Conservation", [
    "Value of biodiversity",
    "Conservation — in-situ, ex-situ, CITES"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "6 — Water, Soil and Food", [
    "Water and aquatic food production",
    "Soil — degradation and conservation",
    "Terrestrial food production — sustainability"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "7 — Energy and Atmosphere", [
    "Atmosphere — ozone, smog, acid deposition",
    "Energy production and security"
  ]),

  ...mk("Environmental Systems & Societies", "DP", "IB DP", "8 — Climate Change and Sustainability", [
    "Climate change — greenhouse effect, impacts",
    "Sustainability — EVS, ecological footprint, EIA"
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // LANGUAGE & LITERATURE
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Membaca & Sastra", [
    "Analisis cerpen — unsur intrinsik & ekstrinsik",
    "Analisis novel — tema, karakter, alur, latar",
    "Analisis puisi — majas, citraan, diksi, rima",
    "Teks eksplanasi — struktur & kaidah kebahasaan",
    "Teks argumentasi & persuasi",
    "Teks laporan & deskripsi",
    "Teks prosedur",
  ]),
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Menulis", [
    "Esai argumentatif — struktur & pengembangan argumen",
    "Karya ilmiah — rumusan masalah, metodologi, pembahasan",
    "Surat resmi & tidak resmi",
    "Cerita pendek — penulisan kreatif",
    "Pidato & teks presentasi",
  ]),
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Tata Bahasa", [
    "Kata baku & PUEBI",
    "Kalimat efektif — konjungsi & kohesi",
    "Paragraf — koherensi & pengembangan",
    "Jenis kalimat — tunggal, majemuk",
    "Diksi & gaya bahasa",
  ]),
  ...mk("English", "IGCSE", "IGCSE", "Reading & Literature", [
    "Literary devices — metaphor, simile, symbolism, irony",
    "Poetry analysis — form, imagery, tone, theme",
    "Prose analysis — narrative voice, structure, character",
    "Drama — theatrical techniques, dialogue, stagecraft",
  ]),
  ...mk("English", "IGCSE", "IGCSE", "Writing", [
    "Narrative writing — plot, setting, character",
    "Descriptive writing — sensory details, mood",
    "Argumentative writing — thesis, evidence, counter-argument",
    "Summary writing — paraphrase & concision",
    "Report & article writing",
  ]),
  ...mk("English", "IGCSE", "IGCSE", "Language Skills", [
    "Grammar — tenses, conditionals, modals",
    "Passive voice & reported speech",
    "Vocabulary — academic word list, collocations",
    "Punctuation & sentence variety",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // KURIKULUM NASIONAL — SMP (Matematika, Fisika, Kimia, Biologi)
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Matematika", "SMP 7", "Kelas 7 (SMP)", "Bilangan", [
    "Bilangan bulat & operasi hitung",
    "Bilangan pecahan, desimal, persen",
    "Perbandingan senilai & berbalik nilai",
    "Skala pada peta & denah",
    "Aritmetika sosial — untung, rugi, bunga, diskon",
  ]),
  ...mk("Matematika", "SMP 7", "Kelas 7 (SMP)", "Himpunan & Aljabar", [
    "Himpunan — notasi, operasi, diagram Venn",
    "Bentuk aljabar & operasinya",
    "Persamaan linear satu variabel (PLSV)",
    "Pertidaksamaan linear satu variabel",
  ]),
  ...mk("Matematika", "SMP 7", "Kelas 7 (SMP)", "Geometri & Data", [
    "Garis, sudut, dan hubungan antar sudut",
    "Segitiga & segiempat — sifat, keliling, luas",
    "Penyajian data — tabel, diagram batang/garis/lingkaran",
    "Ukuran pemusatan — mean, median, modus",
  ]),
  ...mk("Matematika", "SMP 8", "Kelas 8 (SMP)", "Aljabar & Fungsi", [
    "Relasi & fungsi — domain, kodomain, range",
    "Persamaan garis lurus & gradien",
    "Sistem persamaan linear dua variabel (SPLDV)",
    "Faktorisasi bentuk aljabar",
  ]),
  ...mk("Matematika", "SMP 8", "Kelas 8 (SMP)", "Geometri", [
    "Teorema Pythagoras & penerapannya",
    "Lingkaran — unsur, keliling, luas, sudut pusat & keliling",
    "Bangun ruang sisi datar — kubus, balok, prisma, limas",
    "Garis singgung lingkaran",
  ]),
  ...mk("Matematika", "SMP 8", "Kelas 8 (SMP)", "Statistika & Peluang", [
    "Penyajian data kelompok",
    "Peluang empirik & teoretik",
    "Ruang sampel & titik sampel",
  ]),
  ...mk("Matematika", "SMP 9", "Kelas 9 (SMP)", "Bilangan & Aljabar", [
    "Bilangan berpangkat & bentuk akar",
    "Persamaan kuadrat — pemfaktoran, rumus abc",
    "Fungsi kuadrat — grafik, titik puncak, diskriminan",
  ]),
  ...mk("Matematika", "SMP 9", "Kelas 9 (SMP)", "Transformasi & Geometri", [
    "Transformasi — translasi, refleksi, rotasi, dilatasi",
    "Kesebangunan & kekongruenan",
    "Bangun ruang sisi lengkung — tabung, kerucut, bola",
  ]),
  ...mk("Matematika", "SMP 9", "Kelas 9 (SMP)", "Statistika & Peluang", [
    "Statistika lanjut — kuartil, jangkauan",
    "Peluang kejadian majemuk",
  ]),

  ...mk("Fisika", "SMP 7", "Kelas 7 (SMP)", "Besaran & Zat", [
    "Besaran pokok & turunan, satuan SI",
    "Pengukuran — jangka sorong, mikrometer",
    "Suhu & pemuaian — termometer, kalibrasi",
    "Wujud zat & perubahan wujud",
  ]),
  ...mk("Fisika", "SMP 7", "Kelas 7 (SMP)", "Kalor & Gerak", [
    "Kalor — kalor jenis, kapasitas kalor, perpindahan kalor",
    "Asas Black & perubahan wujud",
    "Gerak lurus — kelajuan, kecepatan, percepatan",
    "Gerak lurus beraturan (GLB) & GLBB",
  ]),
  ...mk("Fisika", "SMP 8", "Kelas 8 (SMP)", "Gaya & Energi", [
    "Gaya & resultan gaya",
    "Hukum Newton I, II, III",
    "Usaha & energi — kinetik, potensial",
    "Daya",
    "Pesawat sederhana — tuas, katrol, bidang miring",
  ]),
  ...mk("Fisika", "SMP 8", "Kelas 8 (SMP)", "Tekanan & Gelombang", [
    "Tekanan zat padat, cair (Hukum Pascal & Archimedes), gas",
    "Getaran & gelombang — frekuensi, periode, cepat rambat",
    "Bunyi — resonansi, gema, ultrasonik",
    "Cahaya & alat optik — cermin, lensa, mata",
  ]),
  ...mk("Fisika", "SMP 9", "Kelas 9 (SMP)", "Listrik & Magnet", [
    "Listrik statis — muatan, Hukum Coulomb",
    "Listrik dinamis — Hukum Ohm, rangkaian seri & paralel",
    "Energi & daya listrik",
    "Kemagnetan — medan magnet, elektromagnet, induksi",
  ]),
  ...mk("Fisika", "SMP 9", "Kelas 9 (SMP)", "Tata Surya", [
    "Tata surya — planet, satelit, gerhana",
    "Rotasi & revolusi bumi",
  ]),

  ...mk("Kimia", "SMP 7", "Kelas 7 (SMP)", "Zat & Perubahan", [
    "Klasifikasi materi — unsur, senyawa, campuran",
    "Pemisahan campuran — filtrasi, distilasi, kromatografi",
    "Perubahan fisika & kimia",
    "Sifat asam, basa, garam & indikator",
  ]),
  ...mk("Kimia", "SMP 8", "Kelas 8 (SMP)", "Partikel Materi", [
    "Atom, molekul, ion",
    "Teori atom dasar",
    "Partikel penyusun materi — proton, neutron, elektron",
    "Zat aditif & adiktif",
  ]),
  ...mk("Kimia", "SMP 9", "Kelas 9 (SMP)", "Reaksi & Larutan", [
    "Reaksi kimia sederhana — ciri & persamaan reaksi",
    "Hukum kekekalan massa (Lavoisier)",
    "Larutan asam-basa & pH",
    "Korosi & pencegahannya",
  ]),

  ...mk("Biologi", "SMP 7", "Kelas 7 (SMP)", "Makhluk Hidup & Lingkungan", [
    "Ciri-ciri makhluk hidup",
    "Klasifikasi makhluk hidup — 5 kingdom",
    "Ekosistem — komponen biotik & abiotik",
    "Rantai makanan & jaring-jaring makanan",
    "Interaksi antar makhluk hidup",
  ]),
  ...mk("Biologi", "SMP 8", "Kelas 8 (SMP)", "Sistem Tubuh Manusia", [
    "Sistem gerak — rangka, otot, sendi",
    "Sistem pencernaan & enzim",
    "Sistem pernapasan",
    "Sistem peredaran darah",
    "Sistem ekskresi",
  ]),
  ...mk("Biologi", "SMP 9", "Kelas 9 (SMP)", "Reproduksi & Pewarisan Sifat", [
    "Sistem reproduksi manusia",
    "Pewarisan sifat — gen, kromosom, Hukum Mendel",
    "Persilangan monohibrid & dihibrid",
    "Bioteknologi — konvensional & modern",
    "Kelangsungan hidup & adaptasi",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // KURIKULUM NASIONAL — SMA MIPA (Matematika, Fisika, Kimia, Biologi)
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Matematika", "SMA 10", "Kelas 10 (SMA)", "Aljabar & Fungsi", [
    "Eksponen & logaritma — sifat, persamaan, pertidaksamaan",
    "Persamaan & pertidaksamaan nilai mutlak",
    "Sistem persamaan linear tiga variabel (SPLTV)",
    "Sistem pertidaksamaan dua variabel",
    "Fungsi — komposisi & invers",
  ]),
  ...mk("Matematika", "SMA 10", "Kelas 10 (SMA)", "Trigonometri & Vektor", [
    "Perbandingan trigonometri — sin, cos, tan",
    "Sudut istimewa & kuadran",
    "Aturan sinus & cosinus",
    "Vektor — operasi, proyeksi, sudut antar vektor",
  ]),
  ...mk("Matematika", "SMA 10", "Kelas 10 (SMA)", "Barisan & Deret", [
    "Barisan & deret aritmetika",
    "Barisan & deret geometri",
    "Deret geometri tak hingga",
    "Notasi sigma",
  ]),
  ...mk("Matematika", "SMA 11", "Kelas 11 (SMA)", "Aljabar Lanjut", [
    "Program linear — model matematika & nilai optimum",
    "Matriks — operasi, determinan, invers",
    "Transformasi geometri & komposisinya",
    "Polinomial — teorema sisa & faktor",
    "Lingkaran — persamaan & garis singgung",
  ]),
  ...mk("Matematika", "SMA 11", "Kelas 11 (SMA)", "Kalkulus", [
    "Limit fungsi aljabar & trigonometri",
    "Turunan — aturan, aplikasi (maks/min, laju)",
    "Gradien & garis singgung kurva",
    "Integral tak tentu",
    "Integral tentu & luas daerah",
  ]),
  ...mk("Matematika", "SMA 12", "Kelas 12 (SMA)", "Statistika & Peluang", [
    "Statistika — mean, median, modus, kuartil, simpangan baku",
    "Kaidah pencacahan — aturan perkalian, permutasi, kombinasi",
    "Peluang kejadian — tunggal & majemuk",
    "Peluang bersyarat & kejadian saling bebas",
    "Dimensi tiga — jarak titik, garis, bidang",
  ]),

  ...mk("Fisika", "SMA 10", "Kelas 10 (SMA)", "Mekanika", [
    "Besaran, satuan & angka penting",
    "Vektor & resultan gaya",
    "Gerak lurus (GLB & GLBB) & gerak parabola",
    "Hukum Newton & penerapan",
    "Usaha, energi & daya",
    "Momentum, impuls & tumbukan",
    "Gerak melingkar beraturan",
    "Hukum gravitasi Newton",
  ]),
  ...mk("Fisika", "SMA 11", "Kelas 11 (SMA)", "Fluida & Termodinamika", [
    "Elastisitas & Hukum Hooke",
    "Fluida statis — tekanan hidrostatis, Pascal, Archimedes",
    "Fluida dinamis — debit, kontinuitas, Bernoulli",
    "Suhu, kalor & perpindahan kalor",
    "Termodinamika — hukum ke-0/1/2, mesin Carnot",
  ]),
  ...mk("Fisika", "SMA 11", "Kelas 11 (SMA)", "Gelombang & Optik", [
    "Getaran harmonik sederhana",
    "Gelombang mekanik — transversal & longitudinal",
    "Bunyi — cepat rambat, efek Doppler",
    "Gelombang cahaya — interferensi, difraksi, polarisasi",
    "Alat optik — mata, lup, mikroskop, teleskop",
  ]),
  ...mk("Fisika", "SMA 12", "Kelas 12 (SMA)", "Listrik & Magnet", [
    "Listrik statis — Hukum Coulomb, medan & potensial listrik",
    "Kapasitor",
    "Listrik dinamis — Hukum Ohm, Kirchhoff, rangkaian",
    "Medan magnet & gaya Lorentz",
    "Induksi elektromagnetik & Hukum Faraday",
    "Arus bolak-balik (AC) — rangkaian RLC",
  ]),
  ...mk("Fisika", "SMA 12", "Kelas 12 (SMA)", "Fisika Modern", [
    "Relativitas khusus",
    "Radiasi benda hitam & efek fotolistrik",
    "Fisika inti & radioaktivitas",
    "Sumber energi & reaktor",
  ]),

  ...mk("Kimia", "SMA 10", "Kelas 10 (SMA)", "Struktur Atom & Ikatan", [
    "Struktur atom & konfigurasi elektron",
    "Sistem periodik unsur",
    "Ikatan kimia — ion, kovalen, logam",
    "Bentuk molekul & kepolaran",
    "Stoikiometri — mol, massa, volume, pereaksi pembatas",
  ]),
  ...mk("Kimia", "SMA 10", "Kelas 10 (SMA)", "Larutan & Redoks", [
    "Larutan elektrolit & non-elektrolit",
    "Konsep reaksi redoks & bilangan oksidasi",
    "Tata nama senyawa",
    "Persamaan reaksi & penyetaraan",
  ]),
  ...mk("Kimia", "SMA 11", "Kelas 11 (SMA)", "Termokimia & Kinetika", [
    "Termokimia — entalpi, Hukum Hess, kalorimeter",
    "Laju reaksi & faktor yang memengaruhi",
    "Kesetimbangan kimia & tetapan Kc/Kp",
    "Pergeseran kesetimbangan (Le Chatelier)",
  ]),
  ...mk("Kimia", "SMA 11", "Kelas 11 (SMA)", "Asam-Basa & Kesetimbangan", [
    "Teori asam-basa (Arrhenius, Bronsted-Lowry, Lewis)",
    "pH larutan & perhitungannya",
    "Hidrolisis garam",
    "Larutan penyangga (buffer)",
    "Titrasi asam-basa",
    "Kelarutan & hasil kali kelarutan (Ksp)",
  ]),
  ...mk("Kimia", "SMA 12", "Kelas 12 (SMA)", "Sifat Koligatif & Unsur", [
    "Sifat koligatif larutan — penurunan tekanan uap, kenaikan titik didih, penurunan titik beku, tekanan osmotik",
    "Kimia unsur — golongan utama & transisi",
    "Senyawa karbon & gugus fungsi",
    "Reaksi senyawa karbon",
    "Makromolekul — polimer, karbohidrat, protein, lemak",
  ]),

  ...mk("Biologi", "SMA 10", "Kelas 10 (SMA)", "Keanekaragaman Hayati", [
    "Keanekaragaman hayati & klasifikasi",
    "Virus — struktur, replikasi, peran",
    "Bakteri & archaebacteria",
    "Jamur (fungi) — ciri & peran",
    "Plantae — lumut, paku, tumbuhan berbiji",
    "Animalia — invertebrata & vertebrata",
  ]),
  ...mk("Biologi", "SMA 10", "Kelas 10 (SMA)", "Ekologi", [
    "Ekosistem & aliran energi",
    "Daur biogeokimia",
    "Populasi & komunitas",
    "Perubahan lingkungan & pencemaran",
  ]),
  ...mk("Biologi", "SMA 11", "Kelas 11 (SMA)", "Sel & Jaringan", [
    "Struktur & fungsi sel",
    "Transport membran — difusi, osmosis, transpor aktif",
    "Jaringan tumbuhan & hewan",
    "Sistem gerak — rangka & otot",
    "Sistem sirkulasi — jantung, darah, pembuluh",
  ]),
  ...mk("Biologi", "SMA 11", "Kelas 11 (SMA)", "Sistem Organ", [
    "Sistem pencernaan",
    "Sistem pernapasan",
    "Sistem ekskresi — ginjal, kulit, paru, hati",
    "Sistem koordinasi — saraf, hormon, indra",
    "Sistem reproduksi",
    "Sistem imun",
  ]),
  ...mk("Biologi", "SMA 12", "Kelas 12 (SMA)", "Metabolisme & Genetika", [
    "Pertumbuhan & perkembangan tumbuhan",
    "Enzim & metabolisme",
    "Fotosintesis & respirasi sel",
    "Materi genetik — DNA, RNA, sintesis protein",
    "Pembelahan sel — mitosis & meiosis",
    "Hukum Mendel & persilangan",
  ]),
  ...mk("Biologi", "SMA 12", "Kelas 12 (SMA)", "Evolusi & Bioteknologi", [
    "Teori evolusi & bukti-bukti",
    "Seleksi alam & spesiasi",
    "Bioteknologi — rekayasa genetika, kloning",
    "Dampak bioteknologi",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // KURIKULUM NASIONAL — SMA IPS & BAHASA
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Ekonomi", "SMA 10", "Kelas 10 (SMA)", "Dasar Ekonomi", [
    "Konsep dasar ilmu ekonomi — kelangkaan, pilihan, biaya peluang",
    "Masalah pokok ekonomi & sistem ekonomi",
    "Pelaku ekonomi — rumah tangga, perusahaan, pemerintah",
    "Permintaan, penawaran & keseimbangan pasar",
    "Elastisitas permintaan & penawaran",
    "Pasar & struktur pasar",
  ]),
  ...mk("Ekonomi", "SMA 11", "Kelas 11 (SMA)", "Makroekonomi", [
    "Pendapatan nasional — PDB, PNB, metode perhitungan",
    "Pertumbuhan & pembangunan ekonomi",
    "Inflasi — jenis, sebab, dampak",
    "Kebijakan fiskal & moneter",
    "APBN & APBD",
    "Perpajakan",
    "Kerja sama ekonomi internasional & perdagangan internasional",
  ]),
  ...mk("Ekonomi", "SMA 12", "Kelas 12 (SMA)", "Badan Usaha & Manajemen", [
    "BUMN, BUMD, BUMS & koperasi",
    "Manajemen — fungsi & bidang",
    "Pasar modal — saham, obligasi, reksa dana",
    "Akuntansi dasar sebagai alat pengambilan keputusan",
  ]),

  ...mk("Akuntansi", "SMA 11", "Kelas 11 (SMA)", "Siklus Akuntansi", [
    "Persamaan dasar akuntansi",
    "Transaksi & bukti transaksi",
    "Jurnal umum",
    "Buku besar & neraca saldo",
    "Jurnal penyesuaian",
    "Neraca lajur (worksheet)",
  ]),
  ...mk("Akuntansi", "SMA 12", "Kelas 12 (SMA)", "Laporan Keuangan", [
    "Laporan laba rugi",
    "Laporan perubahan modal/ekuitas",
    "Neraca (posisi keuangan)",
    "Jurnal penutup & penutupan buku",
    "Akuntansi perusahaan dagang — jurnal khusus",
    "Persediaan — FIFO, LIFO, rata-rata",
  ]),

  ...mk("Sejarah", "SMA 10", "Kelas 10 (SMA)", "Sejarah Indonesia", [
    "Konsep berpikir sejarah — kronologis, diakronik, sinkronik",
    "Masa pra-aksara & masuknya Hindu-Buddha",
    "Kerajaan Islam di Nusantara",
    "Kolonialisme & imperialisme Eropa",
    "Historiografi Indonesia",
  ]),
  ...mk("Sejarah", "SMA 11", "Kelas 11 (SMA)", "Pergerakan & Kemerdekaan", [
    "Pergerakan nasional Indonesia",
    "Pendudukan Jepang",
    "Proklamasi kemerdekaan",
    "Revolusi mempertahankan kemerdekaan",
    "Konferensi Meja Bundar",
  ]),
  ...mk("Sejarah", "SMA 12", "Kelas 12 (SMA)", "Indonesia Modern & Dunia", [
    "Demokrasi liberal & terpimpin",
    "Orde Baru — pembangunan & krisis",
    "Reformasi 1998",
    "Perang Dunia I & II",
    "Perang Dingin",
    "Dekolonisasi Asia-Afrika & Gerakan Non-Blok",
  ]),

  ...mk("Geografi", "SMA 10", "Kelas 10 (SMA)", "Dasar Geografi", [
    "Hakikat, ruang lingkup & prinsip geografi",
    "Peta, proyeksi, skala & interpretasi",
    "Penginderaan jauh & SIG",
    "Litosfer — tenaga endogen & eksogen",
    "Atmosfer — cuaca & iklim",
    "Hidrosfer — siklus air, sungai, danau",
  ]),
  ...mk("Geografi", "SMA 11", "Kelas 11 (SMA)", "Lingkungan & SDA", [
    "Biosfer — persebaran flora & fauna",
    "Antroposfer — dinamika penduduk",
    "Sumber daya alam & pengelolaannya",
    "Lingkungan hidup & pembangunan berkelanjutan",
    "Mitigasi bencana alam",
  ]),
  ...mk("Geografi", "SMA 12", "Kelas 12 (SMA)", "Kewilayahan", [
    "Pola keruangan desa & kota",
    "Interaksi desa-kota",
    "Wilayah & pewilayahan",
    "Negara maju & berkembang",
    "Pusat pertumbuhan & pengembangan wilayah",
  ]),

  ...mk("Sosiologi", "SMA 10", "Kelas 10 (SMA)", "Interaksi & Sosialisasi", [
    "Fungsi & peran sosiologi",
    "Interaksi sosial — syarat & bentuk",
    "Sosialisasi & pembentukan kepribadian",
    "Nilai & norma sosial",
    "Perilaku menyimpang",
    "Lembaga sosial",
  ]),
  ...mk("Sosiologi", "SMA 11", "Kelas 11 (SMA)", "Struktur & Konflik", [
    "Struktur sosial & diferensiasi",
    "Stratifikasi sosial",
    "Mobilitas sosial",
    "Konflik sosial & integrasi",
    "Kelompok sosial & dinamikanya",
  ]),
  ...mk("Sosiologi", "SMA 12", "Kelas 12 (SMA)", "Perubahan Sosial", [
    "Perubahan sosial & modernisasi",
    "Globalisasi & dampaknya",
    "Ketimpangan sosial",
    "Kearifan lokal & pemberdayaan komunitas",
    "Evaluasi pemberdayaan",
  ]),

  ...mk("Bahasa Indonesia", "SMA 10", "Kelas 10 (SMA)", "Teks & Struktur", [
    "Teks laporan hasil observasi",
    "Teks eksposisi",
    "Teks anekdot",
    "Teks negosiasi",
    "Teks biografi",
    "Puisi — diksi, majas, imaji",
  ]),
  ...mk("Bahasa Indonesia", "SMA 11", "Kelas 11 (SMA)", "Teks Akademik & Sastra", [
    "Teks prosedur",
    "Teks eksplanasi",
    "Teks ceramah",
    "Teks cerpen — unsur intrinsik & ekstrinsik",
    "Teks proposal",
    "Teks drama",
  ]),
  ...mk("Bahasa Indonesia", "SMA 12", "Kelas 12 (SMA)", "Opini & Surat", [
    "Teks editorial",
    "Teks artikel opini",
    "Teks kritik & esai",
    "Teks novel — analisis unsur",
    "Surat lamaran pekerjaan",
    "Debat — argumen & tata cara",
  ]),

  ...mk("Bahasa Inggris", "SMA 10", "Kelas 10 (SMA)", "Genre Text Dasar", [
    "Narrative text — legend, fable, fairy tale",
    "Descriptive text",
    "Recount text",
    "Procedure text",
    "Report text",
    "Simple present, past, future tense",
  ]),
  ...mk("Bahasa Inggris", "SMA 11", "Kelas 11 (SMA)", "Exposition & Letter", [
    "Analytical exposition",
    "Hortatory exposition",
    "Explanation text",
    "Personal & formal letter",
    "Passive voice & reported speech",
    "Conditional sentences",
  ]),
  ...mk("Bahasa Inggris", "SMA 12", "Kelas 12 (SMA)", "Discussion & Application", [
    "News item",
    "Discussion text",
    "Review text",
    "Application letter & CV",
    "Caption text",
    "Conjunction & sentence connectors",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // NASIONAL — mapel yang sebelumnya TIDAK punya katalog (C3, 2026-10-17)
  //
  // Delapan mapel di `NATIONAL_GROUPS` tidak punya satu pun entri: Sastra
  // Indonesia · Sastra Inggris · Informatika · Pendidikan Agama · PKn / PPKN ·
  // Seni Budaya · Penjaskes · BK. Akibatnya tombol "Pilih dari daftar bab" kosong
  // untuk mapel-mapel itu, dan tutor harus mengetik topik dari nol.
  //
  // Penamaan unit mengikuti **capaian pembelajaran Kurikulum Merdeka** (Fase D
  // untuk SMP, Fase E–F untuk SMA), bukan daftar bab satu penerbit — karena repo
  // ini tidak punya hak untuk menyalin isi buku dan karena tutor memakai buku
  // yang berbeda-beda. Isinya sengaja berupa **kemampuan/CP**, bukan halaman.
  //
  // Kode level memakai pola yang sudah ada (`SMP 7`…`SMA 12`) sehingga
  // `curriculumLevelFilter("National")` menerimanya apa adanya.
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Sastra Indonesia", "SMP 7", "Kelas 7 (SMP)", "Fase D — Teks & Apresiasi Sastra", [
    "Hakikat karya sastra — fiksi & nonfiksi",
    "Unsur intrinsik cerita pendek",
    "Puisi — rima, irama, citraan",
    "Pantun & puisi rakyat",
    "Fabel & legenda",
    "Menulis cerita berdasarkan pengalaman",
  ]),
  ...mk("Sastra Indonesia", "SMP 8", "Kelas 8 (SMP)", "Fase D — Jenis Karya Sastra", [
    "Unsur intrinsik & ekstrinsik cerpen",
    "Novel remaja — alur & tokoh",
    "Puisi bebas & puisi lama",
    "Drama — teks & pementasan sederhana",
    "Resensi buku fiksi",
    "Majas & gaya bahasa",
  ]),
  ...mk("Sastra Indonesia", "SMP 9", "Kelas 9 (SMP)", "Fase D — Analisis & Kritik Sederhana", [
    "Analisis cerpen — tema & amanat",
    "Analisis novel — konflik & penokohan",
    "Membandingkan dua karya sastra",
    "Musikalisasi puisi",
    "Esai tanggapan terhadap karya",
    "Pementasan drama kelas",
  ]),
  ...mk("Sastra Indonesia", "SMA 10", "Kelas 10 (SMA)", "Fase E — Genre Sastra", [
    "Hikayat — ciri & nilai",
    "Cerpen — unsur & analisis",
    "Puisi — analisis struktur & makna",
    "Syair & gurindam",
    "Nilai moral dalam karya sastra",
    "Menulis puisi & cerpen",
  ]),
  ...mk("Sastra Indonesia", "SMA 11", "Kelas 11 (SMA)", "Fase F — Analisis Karya", [
    "Cerpen — analisis unsur pembangun",
    "Puisi kontemporer",
    "Novel Indonesia — alur, tokoh, latar",
    "Drama — naskah & pementasan",
    "Karya ilmiah populer tentang sastra",
    "Resensi & kritik sastra",
  ]),
  ...mk("Sastra Indonesia", "SMA 12", "Kelas 12 (SMA)", "Fase F — Kritik & Esai", [
    "Esai sastra — argumen & bukti",
    "Kritik sastra sederhana",
    "Surat pembaca tentang karya",
    "Perbandingan karya lintas periode",
    "Sastra & nilai kehidupan",
    "Menulis naskah pendek",
  ]),

  ...mk("Sastra Inggris", "SMP 7", "Kelas 7 (SMP)", "Fase D — Literary Basics", [
    "Narrative text — fable & folk tale",
    "Poem — rhyme & imagery",
    "Story elements — character, setting, plot",
    "Vocabulary in literature",
    "Reading aloud & expression",
    "Simple book review",
  ]),
  ...mk("Sastra Inggris", "SMP 8", "Kelas 8 (SMP)", "Fase D — Short Fiction & Drama", [
    "Short story — plot & conflict",
    "Drama script — reading a scene",
    "Poetry — figurative language",
    "Character analysis",
    "Book review — opinion & reason",
    "Literary vocabulary",
  ]),
  ...mk("Sastra Inggris", "SMP 9", "Kelas 9 (SMP)", "Fase D — Comparative Reading", [
    "Comparing two short stories",
    "Theme & moral message",
    "Poetry appreciation",
    "Simple stage performance",
    "Writing a short story",
    "Summary & paraphrase of a text",
  ]),
  ...mk("Sastra Inggris", "SMA 10", "Kelas 10 (SMA)", "Fase E — Literary Genres", [
    "Short story analysis — elements",
    "Poetry — structure & meaning",
    "Narrative text — legend & myth",
    "Literary devices — simile, metaphor, personification",
    "Book review & recommendation",
    "Writing a personal narrative",
  ]),
  ...mk("Sastra Inggris", "SMA 11", "Kelas 11 (SMA)", "Fase F — Analysis & Interpretation", [
    "Analytical reading of fiction",
    "Poetry interpretation",
    "Drama — script analysis",
    "Comparative essay on two texts",
    "Author's purpose & tone",
    "Review essay",
  ]),
  ...mk("Sastra Inggris", "SMA 12", "Kelas 12 (SMA)", "Fase F — Critical Response", [
    "Critical essay — thesis & evidence",
    "Literature & social context",
    "Comparative literature study",
    "Creative writing — short fiction",
    "Presentation of a literary work",
    "Reflection on reading",
  ]),

  ...mk("Informatika", "SMP 7", "Kelas 7 (SMP)", "Fase D — Berpikir Komputasional", [
    "Berpikir komputasional — dekomposisi & pola",
    "Algoritma & flowchart",
    "Pengenalan pemrograman blok",
    "Representasi data — biner & teks",
    "Kolaborasi & etika digital",
    "Perangkat keras & lunak",
  ]),
  ...mk("Informatika", "SMP 8", "Kelas 8 (SMP)", "Fase D — Algoritma & Data", [
    "Variabel & tipe data",
    "Percabangan & perulangan",
    "Struktur data dasar — larik",
    "Pengolahan data spreadsheet",
    "Keamanan data & password",
    "Jejak digital & privasi",
  ]),
  ...mk("Informatika", "SMP 9", "Kelas 9 (SMP)", "Fase D — Sistem & Jaringan", [
    "Sistem komputer — CPU, memori, penyimpanan",
    "Jaringan & internet",
    "Pencarian informasi yang efektif",
    "Dampak sosial teknologi",
    "Dokumentasi & presentasi program",
    "Proyek pemrograman sederhana",
  ]),
  ...mk("Informatika", "SMA 10", "Kelas 10 (SMA)", "Fase E — Pemrograman & Sistem", [
    "Algoritma & pseudocode",
    "Pemrograman teks — Python/JS dasar",
    "Sistem bilangan & enkoding",
    "Jaringan komputer & protokol",
    "Etika & hukum teknologi informasi",
    "Proyek mini berbasis program",
  ]),
  ...mk("Informatika", "SMA 11", "Kelas 11 (SMA)", "Fase F — Basis Data & Analisis", [
    "Basis data relasional & SQL",
    "Struktur data — stack, queue, list",
    "Analisis data & visualisasi",
    "Keamanan siber dasar",
    "Rekayasa perangkat lunak — dasar",
    "Kolaborasi proyek digital",
  ]),
  ...mk("Informatika", "SMA 12", "Kelas 12 (SMA)", "Fase F — Kecerdasan Artifisial & Proyek", [
    "Kecerdasan artifisial — konsep dasar",
    "Pembelajaran mesin — gambaran besar",
    "Komputasi awan & layanan digital",
    "Pengembangan aplikasi sederhana",
    "Literasi data & interpretasi hasil",
    "Proyek akhir informatika",
  ]),

  ...mk("Pendidikan Agama", "SMP 7", "Kelas 7 (SMP)", "Fase D — Iman & Akhlak", [
    "Iman kepada Allah — dalil & makna",
    "Al-Qur'an — tilawah & tajwid dasar",
    "Akhlak terpuji dalam pergaulan",
    "Figur teladan — sifat Rasul",
    "Sejarah Islam awal",
    "Hikmah ibadah harian",
  ]),
  ...mk("Pendidikan Agama", "SMP 8", "Kelas 8 (SMP)", "Fase D — Ibadah & Muamalah", [
    "Ibadah praktis — taharah & salat",
    "Puasa & zakat — ketentuan",
    "Muamalah sederhana",
    "Adab terhadap orang tua & guru",
    "Sejarah Islam Nusantara",
    "Hikmah hari besar Islam",
  ]),
  ...mk("Pendidikan Agama", "SMP 9", "Kelas 9 (SMP)", "Fase D — Ihsan & Kehidupan", [
    "Ihsan & muhasabah",
    "Akhlak sosial — menahan diri",
    "Sejarah Islam — khulafaur rasyidin",
    "Hukum Islam — asas & tujuan",
    "Toleransi & kerukunan",
    "Penerapan ajaran dalam kehidupan",
  ]),
  ...mk("Pendidikan Agama", "SMA 10", "Kelas 10 (SMA)", "Fase E — Aksidah & Syariah", [
    "Aqidah Islam — asas keimanan",
    "Sumber hukum Islam — Al-Qur'an & hadis",
    "Akhlak mulia & karakter",
    "Sejarah peradaban Islam",
    "Ibadah & muamalah",
    "Kajian ayat & hadis pilihan",
  ]),
  ...mk("Pendidikan Agama", "SMA 11", "Kelas 11 (SMA)", "Fase F — Pemikiran & Peradaban", [
    "Pemikiran Islam — fikih & ushul Fikih",
    "Akhlak & etika profesi",
    "Periode pertengahan & abad cemas",
    "Penyebaran Islam dan budaya",
    "Hukum Islam & isu kontemporer",
    "Tafsir & tadabbur",
  ]),
  ...mk("Pendidikan Agama", "SMA 12", "Kelas 12 (SMA)", "Fase F — Kontemporer & Aplikatif", [
    "Islam & ilmu pengetahuan",
    "Kontribusi Islam pada sains",
    "Persoalan sosial kontemporer",
    "Kehidupan Islam di era digital",
    "Presentasi kajian keislaman",
    "Hikmah & amal lainnya",
  ]),

  ...mk("PKn / PPKN", "SMP 7", "Kelas 7 (SMP)", "Fase D — Kesadaran Berbangsa", [
    "Pancasila — kedudukan & fungsi",
    "Sejarah perumusan Pancasila",
    "Norma dalam masyarakat",
    "Semboyan Bhinneka Tunggal Ika",
    "Integrasi nasional",
    "Gotong royong",
  ]),
  ...mk("PKn / PPKN", "SMP 8", "Kelas 8 (SMP)", "Fase D — Konstitusi & Kelembagaan", [
    "UUD NRI 1945 — kedudukan & struktur",
    "Amandemen & perubahan konstitusi",
    "Lembaga negara & tugasnya",
    "Pembagian kekuasaan",
    "Karakter selaras Pancasila",
    "Budaya demokrasi di sekolah",
  ]),
  ...mk("PKn / PPKN", "SMP 9", "Kelas 9 (SMP)", "Fase D — Negara & Masyarakat", [
    "Kedaulatan Negara Kesatuan RI",
    "Wawasan nusantara",
    "Ketahanan nasional",
    "Hak & kewajiban warga negara",
    "Perlindungan hukum & HAM",
    "Persatuan dalam keberagaman",
  ]),
  ...mk("PKn / PPKN", "SMA 10", "Kelas 10 (SMA)", "Fase E — Pancasila & Konstitusi", [
    "Pancasila sebagai dasar negara & ideologi",
    "Konstitusi UUD NRI 1945",
    "Struktur lembaga negara",
    "Sistem pembagian kekuasaan",
    "Demokrasi & partisipasi warga",
    "Kasus pelanggaran hak & upaya perlindungan",
  ]),
  ...mk("PKn / PPKN", "SMA 11", "Kelas 11 (SMA)", "Fase F — Tatanan Hukum & Kewarganegaraan", [
    "Peraturan perundang-undangan",
    "Hukum & peradilan di Indonesia",
    "Kewarganegaraan & status warga",
    "Hak asasi manusia di Indonesia",
    "Kerjasama internasional & nasional",
    "Kasus aktual tata negara",
  ]),
  ...mk("PKn / PPKN", "SMA 12", "Kelas 12 (SMA)", "Fase F — Manusia & Globalisasi", [
    "Hakikat manusia & masyarakat",
    "Globalisasi & identitas bangsa",
    "Kebijakan publik & partisipasi",
    "Keadilan sosial & kesejahteraan",
    "Upaya membangun harmoni sosial",
    "Proyek kewargaan",
  ]),

  ...mk("Seni Budaya", "SMP 7", "Kelas 7 (SMP)", "Fase D — Apresiasi Seni", [
    "Unsur & prinsip seni rupa",
    "Seni musik — nada & ritme",
    "Seni tari — gerak & pola lantai",
    "Seni teater — dasar akting",
    "Apresiasi karya seni",
    "Kreativitas & imajinasi",
  ]),
  ...mk("Seni Budaya", "SMP 8", "Kelas 8 (SMP)", "Fase D —Media & Teknik", [
    "Menggambar bentuk & perspektif",
    "Warna — harmoni & psikologi",
    "Alat musik daerah",
    "Koreografi sederhana",
    "Naskah sketsa drama",
    "Pameran seni sederhana",
  ]),
  ...mk("Seni Budaya", "SMP 9", "Kelas 9 (SMP)", "Fase D — Karya & Pertunjukan", [
    "Seni grafis sederhana",
    "Musik tradisional Nusantara",
    "Tari kreasi",
    "Pementasan drama",
    "Kritik karya seni",
    "Pengalaman berkarya",
  ]),
  ...mk("Seni Budaya", "SMA 10", "Kelas 10 (SMA)", "Fase E — Dasar Seni", [
    "Seni rupa dua & tiga dimensi",
    "Desain & komposisi",
    "Musik — tangga nada & akor",
    "Tari — wiraga, wirama, wirasa",
    "Teater — badan & suara",
    "Apresiasi & pameran",
  ]),
  ...mk("Seni Budaya", "SMA 11", "Kelas 11 (SMA)", "Fase F — Teknik & Ekspresi", [
    "Teknik melukis & media",
    "Fotografi & seni digital",
    "Aransemen musik",
    "Koreografi kelompok",
    "Penyutradaraan karya sederhana",
    "Kurasi pameran sekolah",
  ]),
  ...mk("Seni Budaya", "SMA 12", "Kelas 12 (SMA)", "Fase F — Karya & Presentasi", [
    "Karya seni rupa final & pameran",
    "Presentasi pertunjukan musik",
    "Karya tari & pertunjukan",
    "Produksi teater akhir",
    "Penulisan kritik seni",
    "Portofolio seni",
  ]),

  ...mk("Penjaskes", "SMP 7", "Kelas 7 (SMP)", "Fase D — Gerak & Kebugaran", [
    "Permainan bola besar (sepak bola, bola voli, basket)",
    "Permainan bola kecil (bulu tangkis, tenis meja)",
    "Atletik — lari, lompat, lempar",
    "Kebugaran jasmani",
    "Senam dasar",
    "Kesehatan & pola hidup bersih",
  ]),
  ...mk("Penjaskes", "SMP 8", "Kelas 8 (SMP)", "Fase D — Keterampilan & Sikap", [
    "Teknik dasar permainan bola besar",
    "Teknik dasar permainan bola kecil",
    "Atletik — nomor lanjutan",
    "Senam lantai",
    "Pola makan sehat & gizi",
    "Sportivitas & kerja sama",
  ]),
  ...mk("Penjaskes", "SMP 9", "Kelas 9 (SMP)", "Fase D — Aktivitas & Kesehatan", [
    "Strategi permainan bola besar",
    "Smash & servis dalam bulu tangkis",
    "Kebugaran & latihan sirkuit",
    "Seni bela diri dasar",
    "Kesehatan reproduksi & NAPZA",
    "Pertolongan pertama sederhana",
  ]),
  ...mk("Penjaskes", "SMA 10", "Kelas 10 (SMA)", "Fase E — Keterampilan & Analisis", [
    "Analisis teknik permainan bola besar",
    "Peraturan & taktik permainan",
    "Atletik — nomor lapangan",
    "Kebugaran jasmani — tes",
    "Senam & aktivitas ritmis",
    "Pola hidup sehat",
  ]),
  ...mk("Penjaskes", "SMA 11", "Kelas 11 (SMA)", "Fase F — Program & Aplikasi", [
    "Program latihan kebugaran",
    "Permainan & strategi tim",
    "Senam lantai & alat",
    "Aktivitas air / alternatif",
    "Penyakit & pencegahan",
    "Tes kebugaran & analisis",
  ]),
  ...mk("Penjaskes", "SMA 12", "Kelas 12 (SMA)", "Fase F — Kesehatan & Prestasi", [
    "Latihan kekuatan & daya tahan",
    "Permainan lanjut & turnamen mini",
    "Kesehatan mental & stres",
    "Doping & etika olahraga",
    "Organisasi olahraga & manajemen",
    "Presentasi program kebugaran",
  ]),

  ...mk("BK", "SMP 7", "Kelas 7 (SMP)", "Fase D — Diri & Belajar", [
    "Pengenalan diri & potensi",
    "Adaptasi ke sekolah baru",
    "Cara belajar efektif",
    "Manajemen waktu sederhana",
    "Pergaulan sehat",
    "Motivasi belajar",
  ]),
  ...mk("BK", "SMP 8", "Kelas 8 (SMP)", "Fase D — Sosial & Karier Awal", [
    "Konsep diri & kepercayaan diri",
    "Komunikasi & menyelesaikan konflik",
    "Tanpa perundungan — bullying",
    "Literasi karier dasar",
    "Mengelola emosi",
    "Kebiasaan belajar",
  ]),
  ...mk("BK", "SMP 9", "Kelas 9 (SMP)", "Fase D — Pilihan & Kesiapan", [
    "Memilih sekolah lanjutan",
    "Mengenal minat & bakat",
    "Kesiapan mental ujian",
    "Belajar dari kegagalan",
    "Etika pergaulan remaja",
    "Perencanaan diri",
  ]),
  ...mk("BK", "SMA 10", "Kelas 10 (SMA)", "Fase E — Penyesuaian & Arah", [
    "Kenali bakat & minat",
    "Adaptasi ke jenjang SMA",
    "Strategi belajar mandiri",
    "Persahabatan & toleransi",
    "Kesehatan mental remaja",
    "Pengantar pemilihan jurusan",
  ]),
  ...mk("BK", "SMA 11", "Kelas 11 (SMA)", "Fase F — Perencanaan Masa Depan", [
    "Eksplorasi jurusan & karier",
    "Persiapan tes masuk perguruan tinggi",
    "Manajemen stres akademik",
    "Keterampilan mengambil keputusan",
    "Pergaulan & batas diri",
    "Kegagalan & bangkit",
  ]),
  ...mk("BK", "SMA 12", "Kelas 12 (SMA)", "Fase F — Keputusan & Kematangan", [
    "Finalisasi perencanaan pendidikan lanjut",
    "Persiapan seleksi masuk & beasiswa",
    "Kesiapan kerja awal",
    "Menyusun CV & surat lamaran",
    "Keseimbangan hidup & belajar",
    "Refleksi & perencanaan pribadi",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // PENGUATAN MYP/DP — Sciences MYP 2 & 5, DP Humanities & Languages
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Sciences", "MYP 2", "MYP 2 / Grade 7", "Biology & Chemistry Foundations", [
    "Sel & organel dasar",
    "Klasifikasi makhluk hidup sederhana",
    "Reproduksi tumbuhan & hewan",
    "Zat, campuran & pemisahan",
    "Atom, unsur & senyawa",
    "Reaksi kimia sederhana",
  ]),
  ...mk("Sciences", "MYP 2", "MYP 2 / Grade 7", "Physics Foundations", [
    "Gaya & gerak",
    "Energi — bentuk & transfer",
    "Kelistrikan dasar — rangkaian sederhana",
    "Magnet & elektromagnet",
    "Bunyi & cahaya",
  ]),
  ...mk("Sciences", "MYP 5", "MYP 5 / Grade 10", "Biology & Chemistry", [
    "Genetika dasar — DNA & pewarisan sifat",
    "Evolusi & seleksi alam",
    "Ekosistem & daur materi",
    "Ikatan kimia & stoikiometri dasar",
    "Asam-basa & reaksi redoks",
  ]),
  ...mk("Sciences", "MYP 5", "MYP 5 / Grade 10", "Physics", [
    "Kinematika — GLB, GLBB, parabola",
    "Hukum Newton & momentum",
    "Energi, usaha & daya",
    "Gelombang & bunyi",
    "Listrik & rangkaian",
  ]),

  ...mk("History", "DP", "IB DP", "Prescribed Subjects & World History", [
    "Military leaders — perang & strategi",
    "Conquest & its impact",
    "Rights & protest movements",
    "Conflict & intervention",
    "Perang Dunia I — sebab & dampak",
    "Perang Dunia II & Perang Dingin",
    "Dekolonisasi & kemerdekaan Asia-Afrika",
    "Revolusi industri & sosial",
    "Totalitarian regimes",
  ]),
  ...mk("Geography", "DP", "IB DP", "Core Themes", [
    "Populasi & distribusi penduduk",
    "Climate change & kerentanan",
    "Sumber daya & konsumsi global",
    "Globalisasi & interaksi spasial",
    "Urbanisasi & megakota",
    "Pembangunan berkelanjutan",
    "Mitigasi & adaptasi bencana",
    "Food security & pertanian",
  ]),
  ...mk("Psychology", "DP", "IB DP", "Core Approaches", [
    "Biological approach — otak & perilaku",
    "Cognitive approach — memori & berpikir",
    "Sociocultural approach — budaya & kelompok",
    "Research methods — eksperimen, studi kasus, korelasi",
    "Ethics in psychological research",
    "Abnormal psychology — gangguan & terapi",
    "Developmental psychology",
  ]),
  ...mk("English A", "DP", "IB DP", "Language & Literature", [
    "Textual analysis — prose, poetry, drama",
    "Comparative essay structure",
    "Literary devices — imagery, symbolism, tone",
    "Paper 1 guided analysis",
    "Paper 2 comparative study",
    "Individual Oral (IO) — global issue & extract",
    "Higher Level Essay (HLE)",
  ]),
  ...mk("English B", "DP", "IB DP", "Language Acquisition", [
    "Reading comprehension — text types",
    "Writing — blog, letter, article, speech",
    "Listening — audio & video comprehension",
    "Speaking — individual oral & interaction",
    "Theme: identities, experiences, human ingenuity",
    "Theme: social organization, sharing the planet",
  ]),
  ...mk("French B", "DP", "IB DP", "Language Acquisition", [
    "Compréhension écrite & orale",
    "Production écrite — formats variés",
    "Individual oral & interaction",
    "Grammaire — temps, subjonctif, pronoms",
  ]),
  ...mk("Spanish B", "DP", "IB DP", "Language Acquisition", [
    "Comprensión de lectura & auditiva",
    "Expresión escrita — formatos variados",
    "Oral individual & interacción",
    "Gramática — tiempos, subjuntivo, pronombres",
  ]),
  ...mk("Mandarin B", "DP", "IB DP", "Language Acquisition", [
    "阅读理解 & 听力理解",
    "写作 — 书信、日记、短文",
    "口语 — 个人口头与互动",
    "语法 — 量词、句型、时态标记",
  ]),
  ...mk("Bahasa Indonesia B", "DP", "IB DP", "Language Acquisition", [
    "Pemahaman bacaan & mendengarkan",
    "Menulis — surat, blog, artikel, pidato",
    "Individual oral & interaksi",
    "Tata bahasa — afiksasi, kalimat efektif, ejaan",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // AP (College Board)
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("AP Calculus AB", "AP", "AP", "Differential & Integral Calculus", [
    "Limits & continuity",
    "Derivatives — rules & applications",
    "Related rates & optimization",
    "Integrals — definite & indefinite",
    "Fundamental Theorem of Calculus",
    "Applications of integration — area & volume",
  ]),
  ...mk("AP Calculus BC", "AP", "AP", "Calculus BC", [
    "Parametric & polar calculus",
    "Series — convergence & Taylor/Maclaurin",
    "Integration techniques — parts, partial fractions",
    "Improper integrals",
    "Vector-valued functions & motion",
  ]),
  ...mk("AP Statistics", "AP", "AP", "Statistics", [
    "Exploratory data analysis — distributions & graphs",
    "Sampling & experimental design",
    "Probability & random variables",
    "Sampling distributions & CLT",
    "Confidence intervals",
    "Hypothesis testing — significance tests",
  ]),
  ...mk("AP Biology", "AP", "AP", "Biology", [
    "Chemistry of life & macromolecules",
    "Cell structure & function",
    "Cellular energetics — respiration & photosynthesis",
    "Cell communication & cycle",
    "Heredity & gene expression",
    "Natural selection & ecology",
  ]),
  ...mk("AP Chemistry", "AP", "AP", "Chemistry", [
    "Atomic structure & periodicity",
    "Chemical bonding & molecular geometry",
    "Stoichiometry & reactions",
    "Kinetics & equilibrium",
    "Thermodynamics & electrochemistry",
    "Acids, bases & buffers",
  ]),
  ...mk("AP Physics 1", "AP", "AP", "Algebra-Based Physics", [
    "Kinematics & dynamics",
    "Work, energy & power",
    "Momentum & impulse",
    "Circular motion & gravitation",
    "Simple harmonic motion",
    "Torque & rotational motion",
    "Fluids & waves",
  ]),
  ...mk("AP Physics C: Mechanics", "AP", "AP", "Mechanics", [
    "Kinematics with calculus",
    "Newton's laws & friction",
    "Work, energy & power",
    "Systems of particles & momentum",
    "Rotation — torque & angular momentum",
    "Oscillations & gravitation",
  ]),
  ...mk("AP Microeconomics", "AP", "AP", "Microeconomics", [
    "Supply, demand & elasticity",
    "Consumer & producer surplus",
    "Perfect competition & monopoly",
    "Monopolistic competition & oligopoly",
    "Factor markets & externalities",
    "Government intervention",
  ]),
  ...mk("AP Macroeconomics", "AP", "AP", "Macroeconomics", [
    "GDP, unemployment & inflation",
    "Aggregate demand & supply",
    "Fiscal & monetary policy",
    "Money, banking & financial sector",
    "Economic growth & international trade",
  ]),
  ...mk("AP World History: Modern", "AP", "AP", "World History", [
    "Global tapestry 1200–1450",
    "Networks of exchange 1450–1750",
    "Land-based & maritime empires",
    "Revolutions 1750–1900",
    "Global conflicts 1900–present",
    "Decolonization & globalization",
  ]),
  ...mk("AP US History", "AP", "AP", "US History", [
    "Colonial America & revolution",
    "Constitution & early republic",
    "Civil War & reconstruction",
    "Industrialization & progressive era",
    "Great Depression & New Deal",
    "Cold War & civil rights",
    "Contemporary America",
  ]),
  ...mk("AP Psychology", "AP", "AP", "Psychology", [
    "Research methods & statistics",
    "Biological bases of behavior",
    "Sensation & perception",
    "Learning & memory",
    "Cognition & intelligence",
    "Development, personality & disorders",
  ]),
  ...mk("AP English Language & Composition", "AP", "AP", "Rhetoric & Composition", [
    "Rhetorical analysis — appeals, tone, diction",
    "Argument essay — claim, evidence, reasoning",
    "Synthesis essay — sources & citations",
    "Multiple choice — reading comprehension",
    "Style, grammar & sentence variety",
  ]),
  ...mk("AP Computer Science A", "AP", "AP", "Java Programming", [
    "Primitive types & objects",
    "Control flow & iteration",
    "Arrays & ArrayLists",
    "Methods & recursion",
    "Inheritance & polymorphism",
    "Searching & sorting algorithms",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // AP — mapel yang sebelumnya TIDAK punya katalog (C3, 2026-10-17)
  //
  // Sepuluh mapel AP tidak punya satu pun entri: empat bahasa (Spanish · French ·
  // Japanese · Latin), dua seni (Art History · Music Theory), dua desain
  // (2-D · 3-D Art & Design), dan dua wajib riset (Seminar · Research).
  //
  // Unit di bawah mengikuti **kerangka kursus College Board** (course framework):
  // untuk mata pelajaran bahasa, enam tema AP; untuk seni & desain, tiga
  // komponen portofolio; untuk Seminar & Research, komponen tugas (task). Itu
  // kerangka yang dipakai guru dan yang tercetak di panduan resmi, bukan daftar
  // bab buku tertentu.
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("AP Spanish Language", "AP", "AP", "Six Themes & Language Skills", [
    "Families & communities",
    "Personal & public identities",
    "Beauty & aesthetics",
    "Contemporary life",
    "Science & technology",
    "Global challenges",
    "Interpretive reading & listening",
    "Interpersonal & presentational writing",
  ]),
  ...mk("AP French Language", "AP", "AP", "Six Themes & Language Skills", [
    "Families & communities",
    "Personal & public identities",
    "Beauty & aesthetics",
    "Contemporary life",
    "Science & technology",
    "Global challenges",
    "Interpretive reading & listening",
    "Conversation & culture comparison",
  ]),
  ...mk("AP Japanese Language", "AP", "AP", "Six Themes & Language Skills", [
    "Families & communities",
    "Personal & public identities",
    "Beauty & aesthetics",
    "Contemporary life",
    "Science & technology",
    "Global challenges",
    "Kanji, kana & vocabulary",
    "Keigo & interaction",
  ]),
  ...mk("AP Latin", "AP", "AP", "Vergil & Caesar", [
    "Reading Vergil's Aeneid — comprehension",
    "Reading Caesar's Gallic War — comprehension",
    "Translation — English literal",
    "Analysis of poetic & rhetorical devices",
    "Scanning dactylic hexameter",
    "Classical culture & historical context",
    "Vocabulary & grammar in context",
  ]),
  ...mk("AP Art History", "AP", "AP", "Global & Thematic Art History", [
    "Themes & functions of art",
    "Form, materials & technique",
    "Required works — global prehistory & ancient Mediterranean",
    "Required works — Asia & the Americas",
    "Required works — Europe 1300–1800",
    "Required works — Europe & America 1800–1980",
    "Global contemporary art",
    "Visual analysis & contextual analysis",
  ]),
  ...mk("AP Music Theory", "AP", "AP", "Pitch, Harmony & Form", [
    "Pitch — notation, key & scale",
    "Rhythm & meter",
    "Intervals & chords",
    "Voice leading & harmony",
    "Cadences & phrase structure",
    "Form — binary, ternary, sonata",
    "Sight-singing & dictation",
    "Melodic & harmonic analysis",
  ]),
  ...mk("AP 2-D Art & Design", "AP", "AP", "Portfolio — Elements & Sustained Investigation", [
    "Elements of 2-D art — line, shape, colour",
    "Principles of design",
    "Sustained investigation — inquiry question",
    "Materials & technical processes",
    "Selected works — skill & decision-making",
    "Written evidence & documentation",
    "Portfolio presentation",
  ]),
  ...mk("AP 3-D Art & Design", "AP", "AP", "Portfolio — Form & Sustained Investigation", [
    "Elements of 3-D art — form, mass, space",
    "Materials & sculptural processes",
    "Sustained investigation — inquiry question",
    "Selected works — skill & decision-making",
    "Spatial relationships & installation",
    "Written evidence & documentation",
    "Portfolio presentation",
  ]),
  ...mk("AP Seminar", "AP", "AP", "Task 1 — Individual Research Report", [
    "Question & explore — building a research question",
    "Credibility of sources & evidence",
    "Argument & reasoning",
    "Team, transform & transmit",
    "Individual research report",
    "Individual multimedia presentation",
    "End-of-course exam — reading & argumentation",
  ]),
  ...mk("AP Research", "AP", "AP", "Academic Research & Portfolio", [
    "Choosing a research question",
    "Literature review & synthesis",
    "Research methods & data",
    "Ethics & academic integrity",
    "Academic paper",
    "Poster & presentation",
    "Reflection on the research process",
  ]),
  // Ditambahkan 2026-10-17 bersama sepuluh mapel AP lain. Sebelumnya mapel ini
  // lolos penjaga cakupan **hanya karena** tertaut sebagai alias `AP Biology` —
  // artinya murid AP Environmental Science mendapat unit Biologi AP, bukan
  // kerangka kursusnya sendiri. Kerangka Environmental Science punya tema yang
  // berbeda (living world, populations, earth systems, land & water, energy,
  // pollution, global change).
  ...mk("AP Environmental Science", "AP", "AP", "The Living World & Populations", [
    "Ecosystems — energy flow & matter cycling",
    "Biodiversity & ecosystem services",
    "Population ecology & carrying capacity",
    "Human population & demography",
  ]),
  ...mk("AP Environmental Science", "AP", "AP", "Earth Systems, Land & Water", [
    "Earth systems & plate tectonics",
    "Soil formation, erosion & conservation",
    "Agriculture & pest management",
    "Freshwater & ocean systems",
  ]),
  ...mk("AP Environmental Science", "AP", "AP", "Energy, Pollution & Global Change", [
    "Energy resources & consumption",
    "Atmospheric pollution",
    "Water & solid waste pollution",
    "Global climate change — causes & responses",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // CAMBRIDGE O LEVEL
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics (4024)", "O Level", "O Level", "Mathematics D", [
    "Number, ratio & proportion",
    "Algebra & equations",
    "Functions & graphs",
    "Geometry & mensuration",
    "Trigonometry",
    "Statistics & probability",
  ]),
  ...mk("Additional Mathematics (4037)", "O Level", "O Level", "Additional Mathematics", [
    "Quadratics & polynomials",
    "Indices, surds & logarithms",
    "Binomial expansion",
    "Trigonometric identities & equations",
    "Differentiation & integration",
    "Vectors & kinematics",
  ]),
  ...mk("Biology (5090)", "O Level", "O Level", "Biology", [
    "Cell structure & organisation",
    "Biological molecules & enzymes",
    "Movement in & out of cells",
    "Plant nutrition & transport",
    "Human nutrition & systems",
    "Reproduction, heredity & ecology",
  ]),
  ...mk("Chemistry (5070)", "O Level", "O Level", "Chemistry", [
    "States of matter & atomic structure",
    "Chemical bonding & formulas",
    "Stoichiometry & the mole",
    "Acids, bases & salts",
    "Metals & electrochemistry",
    "Organic chemistry basics",
  ]),
  ...mk("Physics (5054)", "O Level", "O Level", "Physics", [
    "Measurement & motion",
    "Forces, work & energy",
    "Thermal physics & states of matter",
    "Waves & light",
    "Electricity & magnetism",
    "Atomic physics & radioactivity",
  ]),
  ...mk("Economics (2281)", "O Level", "O Level", "Economics", [
    "Basic economic problem & factors of production",
    "Price mechanism — demand & supply",
    "Market structures & elasticity",
    "Money, banking & inflation",
    "Government & the economy",
    "International trade & development",
  ]),
  ...mk("English Language (1123)", "O Level", "O Level", "English Language", [
    "Directed writing — letters, reports, speeches",
    "Narrative & descriptive writing",
    "Reading comprehension",
    "Summary writing",
    "Grammar, punctuation & vocabulary",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // CAMBRIDGE A / AS LEVEL
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Mathematics (9709)", "A Level", "A Level", "Pure Mathematics", [
    "Quadratics, functions & transformations",
    "Coordinate geometry & circles",
    "Trigonometry & identities",
    "Sequences & series",
    "Differentiation & integration",
    "Differential equations basics",
    "Vectors & complex numbers",
  ]),
  ...mk("Mathematics (9709)", "A Level", "A Level", "Statistics & Mechanics", [
    "Probability & distributions",
    "Normal & binomial distribution",
    "Hypothesis testing",
    "Kinematics in one & two dimensions",
    "Forces & Newton's laws",
    "Moments & equilibrium",
  ]),
  ...mk("Further Mathematics (9231)", "A Level", "A Level", "Further Pure", [
    "Complex numbers & polar form",
    "Matrices & linear transformations",
    "Hyperbolic functions",
    "Further calculus & series",
    "Polar coordinates & conics",
  ]),
  ...mk("Biology (9700)", "A Level", "A Level", "Biology", [
    "Cell structure & microscopy",
    "Biological molecules & enzymes",
    "Cell membranes & transport",
    "Cell division & genetics",
    "Energy & respiration / photosynthesis",
    "Homeostasis, coordination & ecology",
  ]),
  ...mk("Chemistry (9701)", "A Level", "A Level", "Chemistry", [
    "Atomic structure & bonding",
    "Energetics & kinetics",
    "Equilibria & acids-bases",
    "Electrochemistry & transition metals",
    "Organic chemistry & mechanisms",
    "Spectroscopy & analysis",
  ]),
  ...mk("Physics (9702)", "A Level", "A Level", "Physics", [
    "Physical quantities & kinematics",
    "Dynamics & forces",
    "Work, energy & circular motion",
    "Oscillations & waves",
    "Electricity & capacitance",
    "Magnetic fields & induction",
    "Quantum & nuclear physics",
  ]),
  ...mk("Economics (9708)", "A Level", "A Level", "Economics", [
    "Scarcity, choice & opportunity cost",
    "Price system & market failure",
    "Government intervention",
    "Macroeconomic objectives & policies",
    "International trade & exchange rates",
    "Economic development",
  ]),
  ...mk("Psychology (9990)", "A Level", "A Level", "Psychology", [
    "Research methods & experimental design",
    "Biological, cognitive & learning approaches",
    "Social approach — conformity & obedience",
    "Clinical & abnormal psychology",
    "Issues, debates & ethics",
  ]),
  ...mk("Computer Science (9618)", "A Level", "A Level", "Computer Science", [
    "Data representation & number systems",
    "Processors, memory & logic circuits",
    "Programming — data structures & algorithms",
    "Networks & the internet",
    "Databases & SQL",
    "Object-oriented programming",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // IB MYP — enam kelompok mapel yang BELUM punya katalog (PEKERJAAN §4 #3)
  //
  // Kenapa ditambahkan: sebelum ini MYP hanya punya EMPAT nama indeks
  // (Mathematics · Sciences · Matematika · Bahasa Indonesia), sehingga delapan
  // kelompok mapel MYP di `lib/ibSubjects.ts` tidak menemukan satu pun topiknya.
  // Isi di bawah mengikuti kerangka resmi MYP (key concept + unit question per
  // tahun), dengan judul topik dalam bahasa yang dipakai tutor di layar.
  //
  // Catatan level: `mk()` memakai label "MYP 1"…"MYP 5" — persis yang dikenali
  // `curriculumLevelFilter()` untuk kurikulum "IB MYP". Topik MYP sengaja TIDAK
  // dipinjam dari DP/IGCSE: isi MYP berbeda (konsep, bukan silabus ujian), dan
  // meminjam membuat tutor merekam topik level lain ke sesi MYP.
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Language & Literature", "MYP 1", "MYP 1 / Grade 6", "Identitas & cerita diri", [
    "Teks naratif — struktur & sudut pandang",
    "Menulis cerita pengalaman pribadi",
    "Puisi sederhana — citraan & rima",
    "Membaca & menanggapi cerita pendek",
    "Jurnal membaca — kebiasaan membaca",
  ]),
  ...mk("Language & Literature", "MYP 1", "MYP 1 / Grade 6", "Komunikasi & media", [
    "Jenis teks — fiksi & nonfiksi",
    "Iklan & poster — pesan visual",
    "Wawancara sederhana — bertanya & mencatat",
    "Presentasi lisan singkat",
    "Teks prosedur — instruksi yang jelas",
  ]),
  ...mk("Language & Literature", "MYP 1", "MYP 1 / Grade 6", "Keterampilan bahasa", [
    "Ejaan & tanda baca dasar",
    "Kalimat efektif — subjek & predikat",
    "Kosakata — sinonim & antonim",
    "Paragraf — gagasan utama & pendukung",
    "Ringkasan & menceritakan ulang",
  ]),
  ...mk("Language & Literature", "MYP 2", "MYP 2 / Grade 7", "Suara & perspektif", [
    "Narator orang pertama vs orang ketiga",
    "Tokoh & penokohan dalam novel remaja",
    "Latar & suasana",
    "Dialog — menulis percakapan yang hidup",
    "Menulis ulang adegan dari sudut pandang lain",
  ]),
  ...mk("Language & Literature", "MYP 2", "MYP 2 / Grade 7", "Teks informatif", [
    "Artikel berita — 5W+1H",
    "Laporan pengamatan sederhana",
    "Brosur & pamflet informatif",
    "Membandingkan dua teks tentang satu isu",
    "Kutipan & menyebut sumber",
  ]),
  ...mk("Language & Literature", "MYP 2", "MYP 2 / Grade 7", "Panggung & suara", [
    "Drama pendek — membaca naskah",
    "Membaca nyaring dengan ekspresi",
    "Monolog singkat",
    "Pantomim & gerak tubuh",
    "Menulis naskah adegan",
  ]),
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Sastra & masyarakat", [
    "Novel — tema & konflik",
    "Cerpen — alur & kejutan",
    "Puisi — majas & makna",
    "Nilai sosial dalam karya sastra",
    "Resensi buku — menilai dengan alasan",
  ]),
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Argumen & bukti", [
    "Menulis paragraf argumentatif",
    "Membedakan fakta & opini",
    "Menanggapi teks — setuju & menolak dengan alasan",
    "Debat kelas — menyusun argumen",
    "Teks editorial — masalah & solusi",
  ]),
  ...mk("Language & Literature", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Media & retorika", [
    "Analisis iklan — teknik persuasi",
    "Berita vs opini di media sosial",
    "Pidato persuasif — membuka & menutup",
    "Infografis — menyampaikan data dengan teks",
    "Hoaks & memeriksa sumber",
  ]),
  ...mk("Language & Literature", "MYP 5", "MYP 5 / Grade 10", "Sastra & identitas", [
    "Novel — penokohan & perkembangan tokoh",
    "Puisi — tafsir & pembacaan kritis",
    "Naskah drama — karakter & konflik",
    "Karya sastra & konteks budaya",
    "Kritik sastra sederhana dengan bukti kutipan",
  ]),
  ...mk("Language & Literature", "MYP 5", "MYP 5 / Grade 10", "Esai & penelitian teks", [
    "Tesis & kerangka esai",
    "Menulis esai argumen dengan bukti teks",
    "Menyusun daftar pustaka sederhana",
    "Menyunting — kejelasan & gaya",
    "Presentasi karya pribadi",
  ]),
  ...mk("Language & Literature", "MYP 5", "MYP 5 / Grade 10", "Genre & adaptasi", [
    "Adaptasi cerita ke naskah/skrip",
    "Sastra bandingan — dua karya satu tema",
    "Fiksi ilmiah & fantasi — membangun dunia",
    "Cerita digital — teks & gambar",
    "Menulis kreatif dengan batasan gaya",
  ]),

  ...mk("Language Acquisition", "MYP 1", "MYP 1 / Grade 6", "Perkenalan & kelas", [
    "Memperkenalkan diri & menyapa",
    "Angka, hari, tanggal",
    "Kosakata sekolah & kelas",
    "Instruksi kelas sederhana",
    "Kalimat tanya dasar",
  ]),
  ...mk("Language Acquisition", "MYP 1", "MYP 1 / Grade 6", "Keluarga", [
    "Anggota keluarga & menyebut orang",
    "Kata ganti & pemilik",
    "Menceritakan keluarga — kalimat sederhana",
    "Kegiatan sehari-hari di rumah",
    "Hobi & kesukaan",
  ]),
  ...mk("Language Acquisition", "MYP 1", "MYP 1 / Grade 6", "Tempat & arah", [
    "Kota & tempat umum",
    "Arah & lokasi — depan, belakang, samping",
    "Transportasi & kendaraan",
    "Belanja — harga & jumlah",
    "Makanan & minuman",
  ]),
  ...mk("Language Acquisition", "MYP 2", "MYP 2 / Grade 7", "Waktu & rutinitas", [
    "Jam & jadwal harian",
    "Kegiatan akhir pekan",
    "Kata kerja waktu lalu",
    "Kata sambung waktu",
    "Menulis jurnal harian singkat",
  ]),
  ...mk("Language Acquisition", "MYP 2", "MYP 2 / Grade 7", "Kesehatan & perasaan", [
    "Bagian tubuh & keluhan",
    "Di dokter — dialog",
    "Perasaan & keadaan",
    "Saran & nasihat sederhana",
    "Gaya hidup sehat",
  ]),
  ...mk("Language Acquisition", "MYP 2", "MYP 2 / Grade 7", "Sekolah & belajar", [
    "Jadwal pelajaran & ekstrakurikuler",
    "Alat & kegiatan belajar",
    "Meminta izin & bertanya",
    "Perbandingan sederhana",
    "Presentasi pendek tentang sekolahku",
  ]),
  ...mk("Language Acquisition", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Pengalaman & cerita", [
    "Menceritakan pengalaman lalu",
    "Kata kerja tidak beraturan",
    "Kalimat majemuk sederhana",
    "Surat/email tidak resmi",
    "Menceritakan film atau buku",
  ]),
  ...mk("Language Acquisition", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Budaya & tradisi", [
    "Perayaan & tradisi",
    "Makanan khas & resep",
    "Lagu & puisi pendek",
    "Membandingkan budaya",
    "Teks deskriptif tentang budaya sendiri",
  ]),
  ...mk("Language Acquisition", "MYP 4-5", "MYP 4-5 / Grade 9-10", "Isu & opini", [
    "Membaca artikel & mengambil inti",
    "Menyampaikan pendapat dengan sopan",
    "Diskusi & debat singkat",
    "Menulis paragraf opini",
    "Laporan singkat tentang isu nyata",
  ]),
  ...mk("Language Acquisition", "MYP 5", "MYP 5 / Grade 10", "Kolaborasi & masa depan", [
    "Cita-cita & rencana studi",
    "Wawancara kerja/beasiswa sederhana",
    "Presentasi kelompok dengan media",
    "Email resmi sederhana",
    "Refleksi belajar bahasa",
  ]),

  ...mk("Individuals & Societies", "MYP 1", "MYP 1 / Grade 6", "Aku & komunitas", [
    "Identitas diri & kelompok",
    "Keluarga & peran sosial",
    "Teman, aturan, dan kebiasaan",
    "Kebutuhan & keinginan",
    "Hak & kewajiban anak",
  ]),
  ...mk("Individuals & Societies", "MYP 1", "MYP 1 / Grade 6", "Tempat & peta", [
    "Membaca peta & lambang",
    "Arah mata angin & skala",
    "Lingkungan sekitar & perubahan",
    "Sumber daya alam sederhana",
    "Cuaca & iklim harian",
  ]),
  ...mk("Individuals & Societies", "MYP 1", "MYP 1 / Grade 6", "Waktu & perubahan", [
    "Kronologi & garis waktu",
    "Sumber sejarah — foto, cerita, benda",
    "Perubahan di lingkungan dari waktu ke waktu",
    "Tokoh lokal & perannya",
    "Mengapa sejarah penting",
  ]),
  ...mk("Individuals & Societies", "MYP 2", "MYP 2 / Grade 7", "Sistem & lembaga", [
    "Aturan & hukum dasar",
    "Struktur pemerintahan sederhana",
    "Peran sekolah & keluarga",
    "Musyawarah & pengambilan keputusan",
    "Simulasi pemilihan kelas",
  ]),
  ...mk("Individuals & Societies", "MYP 2", "MYP 2 / Grade 7", "Ekonomi sehari-hari", [
    "Uang & menabung",
    "Belanja cerdas & anggaran",
    "Pekerjaan & penghasilan",
    "Barang & jasa",
    "Pasar tradisional & modern",
  ]),
  ...mk("Individuals & Societies", "MYP 2", "MYP 2 / Grade 7", "Keragaman & migrasi", [
    "Keragaman budaya di Indonesia",
    "Migrasi & urbanisasi",
    "Toleransi & prasangka",
    "Bahasa & identitas",
    "Studi kasus: perpindahan penduduk",
  ]),
  ...mk("Individuals & Societies", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Revolusi & perubahan", [
    "Revolusi industri & teknologi",
    "Revolusi politik & kemerdekaan",
    "Perubahan sosial & dampaknya",
    "Sumber primer & sekunder",
    "Menulis laporan sejarah singkat",
  ]),
  ...mk("Individuals & Societies", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Pembangunan & lingkungan", [
    "Pertumbuhan penduduk",
    "Sumber daya & keberlanjutan",
    "Pencemaran & perubahan iklim",
    "Pembangunan ekonomi vs lingkungan",
    "Aksi nyata di sekolah",
  ]),
  ...mk("Individuals & Societies", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Globalisasi", [
    "Perdagangan & ketergantungan",
    "Budaya global vs lokal",
    "Teknologi & komunikasi",
    "Ketimpangan & keadilan",
    "Debat: globalisasi menguntungkan siapa",
  ]),
  ...mk("Individuals & Societies", "MYP 5", "MYP 5 / Grade 10", "Kekuasaan & keadilan", [
    "Bentuk pemerintahan",
    "Hak asasi manusia",
    "Konflik & penyelesaiannya",
    "Media & opini publik",
    "Studi kasus kebijakan publik",
  ]),
  ...mk("Individuals & Societies", "MYP 5", "MYP 5 / Grade 10", "Ekonomi & kesejahteraan", [
    "Permintaan & penawaran sederhana",
    "Inflasi & daya beli",
    "Pajak & layanan publik",
    "Kewirausahaan sosial",
    "Proyek mini: anggaran keluarga",
  ]),
  ...mk("Individuals & Societies", "MYP 5", "MYP 5 / Grade 10", "Penelitian masyarakat", [
    "Merumuskan pertanyaan penelitian",
    "Survei & wawancara",
    "Membaca data & grafik sosial",
    "Laporan penelitian mini (MYP Personal Project)",
    "Etika penelitian",
  ]),

  ...mk("Sciences", "MYP 2", "MYP 2 / Grade 7", "Sel & tubuh", [
    "Sel sebagai unit kehidupan",
    "Jaringan & organ",
    "Sistem pencernaan",
    "Sistem pernapasan",
    "Kesehatan & nutrisi",
  ]),
  ...mk("Sciences", "MYP 2", "MYP 2 / Grade 7", "Gerak & gaya", [
    "Gerak lurus & kecepatan",
    "Gaya & pengaruhnya",
    "Massa vs berat",
    "Pesawat sederhana",
    "Tekanan pada zat",
  ]),
  ...mk("Sciences", "MYP 2", "MYP 2 / Grade 7", "Bumi & cuaca", [
    "Lapisan bumi",
    "Batuan & siklus batuan",
    "Cuaca & iklim",
    "Siklus air",
    "Bencana alam & mitigasi",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Materi & reaksi", [
    "Atom & unsur",
    "Tabel periodik dasar",
    "Senyawa & campuran",
    "Perubahan fisika & kimia",
    "Reaksi kimia sederhana",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Energi & listrik", [
    "Bentuk energi & perubahan",
    "Hukum kekekalan energi",
    "Rangkaian listrik sederhana",
    "Magnet & elektromagnet",
    "Energi terbarukan",
  ]),
  ...mk("Sciences", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Genetika & evolusi", [
    "DNA & kromosom",
    "Pewarisan sifat",
    "Adaptasi & seleksi alam",
    "Klasifikasi makhluk hidup",
    "Bioteknologi sederhana",
  ]),
  ...mk("Sciences", "MYP 5", "MYP 5 / Grade 10", "Fisika untuk kehidupan", [
    "Kinematika & grafik gerak",
    "Hukum Newton",
    "Usaha, energi & daya",
    "Gelombang & bunyi",
    "Cahaya & optik dasar",
  ]),
  ...mk("Sciences", "MYP 5", "MYP 5 / Grade 10", "Kimia untuk kehidupan", [
    "Struktur atom & ikatan",
    "Asam, basa & pH",
    "Laju reaksi",
    "Kimia dalam kehidupan sehari-hari",
    "Praktikum & laporan laboratorium",
  ]),
  ...mk("Sciences", "MYP 5", "MYP 5 / Grade 10", "Biologi untuk kehidupan", [
    "Sistem organ & homeostasis",
    "Fotosintesis & respirasi",
    "Ekosistem & rantai makanan",
    "Dampak manusia pada lingkungan",
    "Investigasi ilmiah mandiri",
  ]),

  ...mk("Arts", "MYP 1", "MYP 1 / Grade 6", "Melihat & menggambar", [
    "Unsur seni — garis, bentuk, warna",
    "Menggambar objek dari pengamatan",
    "Warna primer, sekunder, tersier",
    "Kolase & teknik campuran",
    "Jurnal sketsa",
  ]),
  ...mk("Arts", "MYP 1", "MYP 1 / Grade 6", "Bermain musik", [
    "Irama & birama",
    "Menyanyi bersama — nada & tempo",
    "Alat musik sederhana (recorder/perkusi)",
    "Mendengar & mengenali instrumen",
    "Pertunjukan kelas",
  ]),
  ...mk("Arts", "MYP 1", "MYP 1 / Grade 6", "Bermain peran", [
    "Permainan drama & kepercayaan diri",
    "Ekspresi wajah & tubuh",
    "Improvisasi sederhana",
    "Membaca naskah pendek",
    "Pertunjukan kelompok kecil",
  ]),
  ...mk("Arts", "MYP 2", "MYP 2 / Grade 7", "Bentuk & komposisi", [
    "Prinsip desain — keseimbangan & irama visual",
    "Perspektif satu titik",
    "Poster & tipografi dasar",
    "Seni digital sederhana",
    "Kurasi karya pribadi",
  ]),
  ...mk("Arts", "MYP 2", "MYP 2 / Grade 7", "Musik & teknologi", [
    "Notasi dasar & membaca partitur",
    "Akor & harmoni sederhana",
    "Rekaman & editing audio dasar",
    "Musik daerah Indonesia",
    "Komposisi 8 birama",
  ]),
  ...mk("Arts", "MYP 2", "MYP 2 / Grade 7", "Teater & cerita", [
    "Struktur cerita untuk panggung",
    "Karakter & motivasi",
    "Blocking & panggung",
    "Kostum & properti sederhana",
    "Pertunjukan pendek",
  ]),
  ...mk("Arts", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Seni & identitas", [
    "Seni sebagai ungkapan identitas",
    "Seni rupa Indonesia & Asia",
    "Eksperimen media (cat, cetak, digital)",
    "Portofolio proses kreatif",
    "Pameran mini kelas",
  ]),
  ...mk("Arts", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Pertunjukan & produksi", [
    "Peran dalam produksi (pemain, sutradara, teknisi)",
    "Latihan & disiplin panggung",
    "Tata suara & tata cahaya",
    "Apresiasi karya seni — kritik yang sopan",
    "Dokumentasi pertunjukan",
  ]),
  ...mk("Arts", "MYP 5", "MYP 5 / Grade 10", "Karya & makna", [
    "Konsep karya & pernyataan seniman",
    "Riset visual & moodboard",
    "Karya akhir dengan teknik pilihan",
    "Kritik seni terstruktur (deskripsi–analisis–tafsir)",
    "Pameran & presentasi karya",
  ]),
  ...mk("Arts", "MYP 5", "MYP 5 / Grade 10", "Kolaborasi seni", [
    "Proyek lintas bidang seni",
    "Peran & tanggung jawab tim produksi",
    "Menyesuaikan karya untuk penonton",
    "Jadwal & manajemen proyek seni",
    "Refleksi proses berkarya",
  ]),

  ...mk("PHE", "MYP 1", "MYP 1 / Grade 6", "Kebugaran & gerak", [
    "Pemanasan & pendinginan",
    "Komponen kebugaran (kekuatan, kelenturan, daya tahan)",
    "Tes kebugaran sederhana",
    "Permainan bola besar dasar",
    "Atletik dasar — lari & lompat",
  ]),
  ...mk("PHE", "MYP 1", "MYP 1 / Grade 6", "Kesehatan diri", [
    "Kebersihan diri & pubertas",
    "Pola makan seimbang",
    "Tidur & waktu layar",
    "Keselamatan di rumah & sekolah",
    "Pertolongan pertama dasar",
  ]),
  ...mk("PHE", "MYP 2", "MYP 2 / Grade 7", "Permainan & strategi", [
    "Bola basket/voli — aturan & teknik",
    "Kerja sama tim & peran pemain",
    "Taktik menyerang & bertahan",
    "Fair play & sportivitas",
    "Memimpin pemanasan",
  ]),
  ...mk("PHE", "MYP 2", "MYP 2 / Grade 7", "Kesehatan mental", [
    "Mengenali emosi",
    "Stres sekolah & cara mengelola",
    "Persahabatan & tekanan kelompok",
    "Meminta bantuan — siapa & bagaimana",
    "Jurnal kebugaran & suasana hati",
  ]),
  ...mk("PHE", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Latihan & program", [
    "Prinsip latihan (FITT)",
    "Menyusun program latihan pribadi",
    "Cedera olahraga & pencegahan",
    "Nutrisi untuk aktivitas",
    "Mengukur kemajuan",
  ]),
  ...mk("PHE", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Gaya hidup & pilihan", [
    "Zat berbahaya — rokok, vape, alkohol",
    "Literasi kesehatan & sumber informasi",
    "Kesehatan reproduksi (sesuai usia)",
    "Keselamatan berkendara & jalan",
    "Kampanye kesehatan di sekolah",
  ]),
  ...mk("PHE", "MYP 5", "MYP 5 / Grade 10", "Kinerja & analisis gerak", [
    "Analisis teknik gerak dasar",
    "Perencanaan latihan jangka panjang",
    "Penilaian kebugaran mandiri",
    "Olahraga & nilai kerja sama",
    "Laporan program latihan pribadi",
  ]),
  ...mk("PHE", "MYP 5", "MYP 5 / Grade 10", "Kesehatan masyarakat", [
    "Kesehatan publik & pencegahan penyakit",
    "Akses layanan kesehatan",
    "Lingkungan & kesehatan",
    "Proyek aksi sehat (CAS/PHE)",
    "Refleksi gaya hidup sehat",
  ]),

  ...mk("Design", "MYP 1", "MYP 1 / Grade 6", "Siklus desain", [
    "Langkah desain — menyelidiki sampai mengevaluasi",
    "Mengenali masalah di sekitar",
    "Sketsa ide & anotasi",
    "Membuat purwarupa sederhana",
    "Uji coba & perbaikan",
  ]),
  ...mk("Design", "MYP 1", "MYP 1 / Grade 6", "Bahan & alat", [
    "Bahan sehari-hari — kertas, kayu, kain",
    "Alat tangan & keselamatan kerja",
    "Menyambung & merekat",
    "Mengukur & memotong tepat",
    "Merawat & menyimpan alat",
  ]),
  ...mk("Design", "MYP 2", "MYP 2 / Grade 7", "Desain untuk pengguna", [
    "Kebutuhan pengguna & wawancara singkat",
    "Kriteria keberhasilan produk",
    "Gambar kerja sederhana",
    "Purwarupa berfungsi",
    "Umpan balik & revisi",
  ]),
  ...mk("Design", "MYP 2", "MYP 2 / Grade 7", "Digital & data", [
    "Pengantar desain digital (grafis dasar)",
    "Algoritma & langkah berurutan",
    "Spreadsheet sederhana untuk data",
    "Keselamatan digital & privasi",
    "Dokumentasi proses digital",
  ]),
  ...mk("Design", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Desain produk", [
    "Riset kebutuhan pengguna",
    "Memilih bahan & mempertimbangkan keberlanjutan",
    "Prototipe & pengujian fungsional",
    "Biaya & efisiensi produksi",
    "Evaluasi produk jadi",
  ]),
  ...mk("Design", "MYP 3-4", "MYP 3-4 / Grade 8-9", "Sistem & dampak", [
    "Berpikir sistem — masukan, proses, keluaran",
    "Dampak desain pada lingkungan & masyarakat",
    "Desain berkelanjutan",
    "Kolaborasi tim desain",
    "Presentasi solusi kepada pengguna",
  ]),
  ...mk("Design", "MYP 5", "MYP 5 / Grade 10", "Proyek desain mandiri", [
    "Merumuskan masalah desain sendiri",
    "Rencana kerja & jadwal",
    "Purwarupa akhir & dokumentasi",
    "Uji pengguna & data hasil",
    "Evaluasi menyeluruh (MYP Personal Project)",
  ]),
  ...mk("Design", "MYP 5", "MYP 5 / Grade 10", "Inovasi & etika", [
    "Desain untuk aksesibilitas",
    "Kekayaan intelektual & menghargai karya",
    "Keamanan & tanggung jawab produk",
    "Inovasi lokal untuk masalah nyata",
    "Refleksi perjalanan desain",
  ]),

  // ═══════════════════════════════════════════════════════════════════════════
  // IB DP — sepuluh mapel yang BELUM punya katalog (PEKERJAAN §4 #3, putaran 2)
  //
  // Kenapa ditambahkan: DP sudah punya 21 nama indeks, tetapi semuanya dari
  // kelompok yang "akrab" (Matematika, Sains, Bahasa, Ekonomi/Sejarah/Geografi,
  // Psikologi, ESS, TOK/EE/CAS). Sepuluh mapel DP yang sah di `IB_DP_GROUPS`
  // — Filsafat, Politik Global, Masyarakat Digital, Teknologi Desain, SEHS, dan
  // **seluruh kelompok 6 (Arts)** — tidak menemukan satu pun topiknya.
  //
  // Isi mengikuti kerangka resmi silabus DP (tema wajib + area/topik pilihan),
  // dengan judul dalam bahasa yang dipakai tutor di layar. Level sengaja bernilai
  // **"DP"** supaya lolos `curriculumLevelFilter("IB DP")` (perbandingan PERSIS
  // `"dp"`, bukan awalan) dan mendapat bonus relevansi dari `targetLevelFor`.
  //
  // Kelompok 6 (Arts) sengaja TIDAK meminjam katalog MYP "Arts": isinya beda
  // (DP menuntut perbandingan, kurasi, dan presentasi karya), dan levelnya beda —
  // meminjam akan membuat tutor merekam topik MYP ke sesi DP.
  // ═══════════════════════════════════════════════════════════════════════════
  ...mk("Philosophy", "DP", "IB DP", "Core theme — Being human", [
    "Tubuh & pikiran — apa itu manusia?",
    "Identitas pribadi sepanjang waktu",
    "Kebebasan & determinisme",
    "Kesadaran & pengalaman subjektif",
    "Manusia sebagai makhluk sosial",
  ]),
  ...mk("Philosophy", "DP", "IB DP", "Optional themes — Knowledge", [
    "Sumber pengetahuan & rasionalisme vs empirisme",
    "Skeptisisme & batas pengetahuan",
    "Ilmu pengetahuan — metode & falsifiabilitas",
    "Bias kognitif & keandalan kesaksian",
    "Peran bahasa dalam pengetahuan",
  ]),
  ...mk("Philosophy", "DP", "IB DP", "Optional themes — Ethics & politics", [
    "Teori etika — utilitarianisme, deontologi, keutamaan",
    "Kebebasan berbicara & batasnya",
    "Keadilan distributif",
    "Hak asasi & kewajiban",
    "Etika terapan (lingkungan, teknologi, kedokteran)",
  ]),
  ...mk("Philosophy", "DP", "IB DP", "Keterampilan filsafat", [
    "Menganalisis argumen — premis & kesimpulan",
    "Mengenali kekeliruan berpikir (fallacy)",
    "Menulis esai filsafat berstruktur",
    "Membandingkan dua pandangan filsuf",
    "Menggunakan contoh nyata sebagai bukti",
  ]),

  ...mk("Global Politics", "DP", "IB DP", "People, power & politics", [
    "Konsep kekuasaan & otoritas",
    "Negara, bangsa & kedaulatan",
    "Legitimasi & partisipasi politik",
    "Aktor non-negara & perusahaan multinasional",
    "Studi kasus: kekuasaan dalam kebijakan nyata",
  ]),
  ...mk("Global Politics", "DP", "IB DP", "Human rights", [
    "Instrumen HAM internasional (UDHR, konvensi)",
    "HAM & kedaulatan negara — debat intervensi",
    "Pelanggaran HAM & mekanisme penegakan",
    "Kelompok rentan & perlindungannya",
    "Studi kasus: advokasi HAM",
  ]),
  ...mk("Global Politics", "DP", "IB DP", "Development", [
    "Mengukur pembangunan — PDB vs indeks lain",
    "Ketimpangan global & lokal",
    "Bantuan pembangunan & utang",
    "Pembangunan berkelanjutan (SDGs)",
    "Studi kasus: pembangunan di negara berkembang",
  ]),
  ...mk("Global Politics", "DP", "IB DP", "Peace & conflict", [
    "Penyebab konflik antarnegara & dalam negara",
    "Peran PBB & organisasi regional",
    "Perdamaian negatif vs positif",
    "Resolusi konflik & rekonsiliasi",
    "Studi kasus: perjanjian damai",
  ]),
  ...mk("Global Politics", "DP", "IB DP", "Engagement activity & HL extension", [
    "Merancang aksi politik nyata (engagement activity)",
    "Beberapa perspektif atas satu isu",
    "Menulis laporan engagement activity",
    "Pertanyaan penelitian untuk esai HL",
    "Refleksi keterlibatan politik pribadi",
  ]),

  ...mk("Digital Society", "DP", "IB DP", "Data", [
    "Data pribadi, privasi & persetujuan",
    "Big data & profil otomatis",
    "Kualitas data & bias data",
    "Kepemilikan & tata kelola data",
    "Studi kasus: kebocoran & penyalahgunaan data",
  ]),
  ...mk("Digital Society", "DP", "IB DP", "Algorithms", [
    "Algoritma dalam keputusan sehari-hari",
    "Rekomendasi & gelembung filter",
    "Bias algoritmik & keadilan",
    "Otomatisasi & pengawasan",
    "Akuntabilitas sistem otomatis",
  ]),
  ...mk("Digital Society", "DP", "IB DP", "Computing & networks", [
    "Internet, platform & infrastruktur",
    "Keamanan siber & serangan umum",
    "Komputasi awan & ketergantungan layanan",
    "Perangkat pintar & internet of things",
    "Dampak infrastruktur pada akses",
  ]),
  ...mk("Digital Society", "DP", "IB DP", "Konteks & keterampilan", [
    "Masyarakat digital dalam konteks budaya",
    "Kesenjangan digital (akses & literasi)",
    "Kecerdasan artifisial & pekerjaan",
    "Meneliti isu digital dengan bukti",
    "Menulis rekomendasi kebijakan digital",
  ]),

  ...mk("Design Technology", "DP", "IB DP", "Human factors & ergonomics", [
    "Antropometri & penyesuaian ukuran",
    "Beban kognitif & kelelahan",
    "Aksesibilitas & desain universal",
    "Kenyamanan & keamanan pemakaian",
    "Mengukur kebutuhan pengguna",
  ]),
  ...mk("Design Technology", "DP", "IB DP", "Resource management & sustainable production", [
    "Siklus hidup produk & analisis dampak",
    "Pemilihan bahan & sifatnya",
    "Proses produksi & efisiensi energi",
    "Limbah, daur ulang & ekonomi sirkular",
    "Desain berkelanjutan & regulasi",
  ]),
  ...mk("Design Technology", "DP", "IB DP", "Modelling & digital fabrication", [
    "Gambar teknik & toleransi",
    "Pemodelan 3D & CAD",
    "Pencetakan 3D & pemotongan laser",
    "Pengujian purwarupa & pengukuran",
    "Dokumentasi teknis produk",
  ]),
  ...mk("Design Technology", "DP", "IB DP", "Proyek desain (IA)", [
    "Menyelidiki kebutuhan klien",
    "Menetapkan spesifikasi desain",
    "Mengembangkan & memilih konsep",
    "Membuat & menguji produk",
    "Evaluasi terhadap spesifikasi",
  ]),

  ...mk("SEHS", "DP", "IB DP", "Anatomy", [
    "Sistem rangka & otot",
    "Sendi, gerak & biomekanika dasar",
    "Sistem kardiovaskular & pernapasan",
    "Sistem saraf & kontrol gerak",
    "Analisis gerak pada cabang olahraga",
  ]),
  ...mk("SEHS", "DP", "IB DP", "Exercise physiology", [
    "Sistem energi (ATP-PC, glikolisis, aerobik)",
    "Respons akut terhadap latihan",
    "Adaptasi latihan jangka panjang",
    "Latihan di ketinggian & panas",
    "Pengukuran kapasitas aerobik (VO₂max)",
  ]),
  ...mk("SEHS", "DP", "IB DP", "Energy systems & nutrition", [
    "Kebutuhan energi atlet",
    "Karbohidrat, lemak & protein untuk performa",
    "Hidrasi & elektrolit",
    "Suplemen — bukti & risikonya",
    "Perencanaan makan sebelum & sesudah latihan",
  ]),
  ...mk("SEHS", "DP", "IB DP", "Movement & performance", [
    "Prinsip latihan (FITT & periodisasi)",
    "Keterampilan & pembelajaran motorik",
    "Psikologi olahraga — motivasi & kecemasan",
    "Pencegahan & penanganan cedera",
    "Merancang program latihan untuk atlet nyata",
  ]),

  ...mk("Visual Arts", "DP", "IB DP", "Theoretical practice", [
    "Analisis karya seni — deskripsi sampai evaluasi",
    "Membandingkan karya lintas budaya & zaman",
    "Kurasi pameran & penataan ruang",
    "Praktik seni dalam konteks sosial",
    "Menulis pernyataan seniman (artist statement)",
  ]),
  ...mk("Visual Arts", "DP", "IB DP", "Art-making forms", [
    "Dua dimensi — gambar, lukis, cetak, fotografi",
    "Tiga dimensi — patung, instalasi, keramik",
    "Media elektronik & seni digital",
    "Eksperimen bahan & teknik",
    "Seri karya dengan tema yang berkembang",
  ]),
  ...mk("Visual Arts", "DP", "IB DP", "Curatorial practice & pameran", [
    "Memilih & menyusun karya untuk satu tema",
    "Mengelola ruang & pencahayaan",
    "Menyusun katalog & label karya",
    "Mengundang & memandu penonton",
    "Dokumentasi pameran",
  ]),
  ...mk("Visual Arts", "DP", "IB DP", "Comparative study & process portfolio", [
    "Menganalisis tiga karya dari konteks berbeda",
    "Menghubungkan karya pribadi dengan karya rujukan",
    "Mendokumentasikan proses & revisi",
    "Refleksi kritis atas keputusan artistik",
    "Menyiapkan pameran akhir (exhibition)",
  ]),

  ...mk("Music", "DP", "IB DP", "Musical perception", [
    "Analisis bentuk & struktur musik",
    "Harmoni & progresi akor",
    "Ritme, metrum & poliritme",
    "Tekstur & orkestrasi",
    "Mengenali gaya & periode musik",
  ]),
  ...mk("Music", "DP", "IB DP", "Creating", [
    "Komposisi berdasarkan motif",
    "Menulis untuk instrumen tertentu",
    "Aranemen & adaptasi",
    "Notasi & perangkat lunak musik",
    "Presentasi komposisi sendiri",
  ]),
  ...mk("Music", "DP", "IB DP", "Performing", [
    "Teknik instrumen/vokal tingkat lanjut",
    "Latihan efektif & manajemen waktu",
    "Penampilan solo dengan interpretasi",
    "Bermain dalam ansambel",
    "Mengatasi kecemasan panggung",
  ]),
  ...mk("Music", "DP", "IB DP", "Konteks & penyelidikan musik", [
    "Musik sebagai ekspresi budaya",
    "Musik tradisi Indonesia & dunia",
    "Pengaruh teknologi pada produksi musik",
    "Riset tentang satu genre atau komponis",
    "Menghubungkan konteks dengan karya sendiri",
  ]),

  ...mk("Theatre", "DP", "IB DP", "Theatre in context", [
    "Teater sebagai cermin masyarakat",
    "Tradisi teater dunia & Indonesia",
    "Pengaruh konteks pada pementasan",
    "Dramaturgi & penafsiran naskah",
    "Riset untuk produksi teater",
  ]),
  ...mk("Theatre", "DP", "IB DP", "Theatre processes", [
    "Membangun karakter & latihan akting",
    "Sutradara — konsep & penyutradaraan",
    "Desain panggung, kostum & tata cahaya",
    "Kolaborasi tim produksi",
    "Dokumentasi proses latihan",
  ]),
  ...mk("Theatre", "DP", "IB DP", "Presenting theatre", [
    "Pementasan untuk penonton nyata",
    "Blocking, tempo & ritme pementasan",
    "Mengelola panggung & teknis",
    "Umpan balik penonton & evaluasi",
    "Refleksi kinerja ensambel",
  ]),
  ...mk("Theatre", "DP", "IB DP", "Collaborative project & solonya", [
    "Merancang proyek teater bersama",
    "Berbagi peran dalam tim kolaboratif",
    "Pertunjukan kolaboratif untuk publik",
    "Karya teater solo (theatre in the making)",
    "Menilai proses, bukan hanya hasil",
  ]),

  ...mk("Film", "DP", "IB DP", "Reading film", [
    "Bahasa film — shot, angle, gerak kamera",
    "Editing & kontinuitas",
    "Suara, musik & desain bunyi",
    "Genre & narasi film",
    "Analisis adegan secara rinci",
  ]),
  ...mk("Film", "DP", "IB DP", "Contextualising film", [
    "Film & konteks sosial-politik",
    "Sinema nasional & gerakan film",
    "Pengaruh teknologi pada produksi film",
    "Representasi & keberagaman di layar",
    "Riset untuk proyek film sendiri",
  ]),
  ...mk("Film", "DP", "IB DP", "Inquiry & production", [
    "Menyusun naskah & storyboard",
    "Merencanakan produksi (lokasi, jadwal, peran)",
    "Menyutradarai & mengarahkan aktor",
    "Produksi & pengambilan gambar",
    "Penyuntingan & penyelesaian akhir",
  ]),
  ...mk("Film", "DP", "IB DP", "Collaborative film project", [
    "Peran dalam tim produksi film",
    "Anggaran & sumber daya terbatas",
    "Menampilkan karya untuk penonton",
    "Menerima kritik & merevisi",
    "Refleksi kerja kolaboratif",
  ]),

  ...mk("Dance", "DP", "IB DP", "Composition & choreography", [
    "Merancang gerak dari motif",
    "Struktur koreografi — awal, perkembangan, akhir",
    "Penggunaan ruang, level & arah",
    "Musik & ritme dalam koreografi",
    "Menampilkan koreografi sendiri",
  ]),
  ...mk("Dance", "DP", "IB DP", "Performance", [
    "Teknik tari & kebugaran penari",
    "Ekspresi & kehadiran panggung",
    "Menari dalam kelompok (ensemble)",
    "Latihan & keselamatan tubuh penari",
    "Perbedaan gaya tari (tradisional & modern)",
  ]),
  ...mk("Dance", "DP", "IB DP", "Dance & world culture", [
    "Tari sebagai ekspresi budaya",
    "Tari tradisional Indonesia & dunia",
    "Ritual, upacara & tari sosial",
    "Pengaruh globalisasi pada tari",
    "Analisis makna gerak dalam konteksnya",
  ]),
  ...mk("Dance", "DP", "IB DP", "Inquiry & reflection", [
    "Meneliti satu koreografer atau gaya",
    "Menghubungkan riset dengan karya sendiri",
    "Mendokumentasikan proses koreografi",
    "Refleksi kritis atas pilihan artistik",
    "Menghubungkan karya dengan isu nyata",
  ]),

  // ── Cambridge IGCSE / O Level / AS & A Level tambahan (K17, 2026-12-15) ─────
  // Daftar tingkat unit dari Content overview / Subject content silabus resmi.
  // Sumber halaman dan PDF resmi ada di docs/kerja/SUMBER-KATALOG-CAMBRIDGE-2026-12-15.md.
  ...mk("Combined Science", "IGCSE", "IGCSE", "Cambridge IGCSE Combined Science", [
    "Biology: characteristics of living organisms and cells",
    "Biology: enzymes and nutrition",
    "Biology: respiration, transport and coordination",
    "Chemistry: states of matter and atomic structure",
    "Chemistry: bonding and chemical reactions",
    "Physics: forces, motion and energy",
    "Physics: waves, electricity and magnetism",
    "Practical skills and experimental method",
  ], "science combined"),
  ...mk("Co-ordinated Sciences", "IGCSE", "IGCSE", "Cambridge IGCSE Co-ordinated Sciences", [
    "Biology: cells, enzymes and nutrition",
    "Biology: transport, respiration and coordination",
    "Chemistry: matter, bonding and reactions",
    "Physics: forces, motion and energy",
    "Physics: waves, electricity and magnetism",
    "Practical skills and experimental method",
  ], "coordinated science double award"),
  ...mk("Environmental Management", "IGCSE", "IGCSE", "Cambridge IGCSE Environmental Management", [
    "Rocks and minerals and their exploitation",
    "Energy and the environment",
    "Agriculture and the environment",
    "Water and its management",
    "Oceans and fisheries",
    "Managing natural hazards",
    "The atmosphere and human activities",
    "Human population",
    "Natural ecosystems and human activities",
  ], "environment management"),
  ...mk("Marine Science", "IGCSE", "IGCSE", "Cambridge IGCSE Marine Science", [
    "The Earth and its oceans",
    "Sea water",
    "Marine organisms",
    "Nutrients and energy",
    "Marine ecology",
    "Human influences on the marine environment",
  ]),
  ...mk("Commerce", "IGCSE", "IGCSE", "Cambridge IGCSE Commerce", [
    "Commerce and production",
    "Commercial operations",
    "Globalisation of trade",
    "Logistics in commerce",
    "Aids to trade: advertising, banking and insurance",
    "Sustainability and ethics",
  ]),
  ...mk("Accounting", "IGCSE", "IGCSE", "Cambridge IGCSE Accounting", [
    "The fundamentals of accounting",
    "Sources and recording of data",
    "Verification of accounting records",
    "Accounting procedures",
    "Preparation of financial statements",
    "Analysis and interpretation",
    "Accounting principles and policies",
  ]),
  ...mk("Global Perspectives", "IGCSE", "IGCSE", "Cambridge IGCSE Global Perspectives", [
    "Research skills and gathering evidence",
    "Analysis of global issues and perspectives",
    "Evaluation of sources and arguments",
    "Reflection on learning and collaboration",
    "Team project and action",
    "Communication for different audiences",
  ], "global perspectives"),
  ...mk("Sociology", "IGCSE", "IGCSE", "Cambridge IGCSE Sociology", [
    "Research methods",
    "Identity: self and society",
    "Social stratification and inequality",
    "Family",
    "Education",
    "Crime, deviance and social control",
  ], "sociology"),
  ...mk("Psychology", "IGCSE", "IGCSE", "Cambridge IGCSE Psychology", [
    "Memory and forgetting",
    "Sleep and dreams",
    "Prosocial behaviour",
    "Visual perception",
    "Motivation and needs",
    "Language development",
    "Research methods",
  ], "psychology"),
  ...mk("Bahasa Indonesia Cambridge", "IGCSE", "IGCSE", "Cambridge IGCSE Bahasa Indonesia", [
    "Health and fitness",
    "Home life",
    "Education and training",
    "Free time",
    "The world we live in",
    "Reading, writing and speaking skills",
  ], "bahasa indonesia"),
  ...mk("French", "IGCSE", "IGCSE", "Cambridge IGCSE French", [
    "Everyday activities",
    "Personal and social life",
    "The world around us",
    "The world of work",
    "The international world",
    "Grammar, vocabulary and language skills",
  ], "french"),
  ...mk("Spanish", "IGCSE", "IGCSE", "Cambridge IGCSE Spanish", [
    "Everyday activities",
    "Personal and social life",
    "The world around us",
    "The world of work",
    "The international world",
    "Grammar, vocabulary and language skills",
  ], "spanish"),
  ...mk("German", "IGCSE", "IGCSE", "Cambridge IGCSE German", [
    "Everyday activities",
    "Personal and social life",
    "The world around us",
    "The world of work",
    "The international world",
    "Grammar, vocabulary and language skills",
  ], "german"),
  ...mk("Art & Design", "IGCSE", "IGCSE", "Cambridge IGCSE Art & Design", [
    "Painting and related media",
    "Graphic communication",
    "Three-dimensional design",
    "Textiles and fashion",
    "Photography",
    "Portfolio and externally set assignment",
  ], "art and design"),
  ...mk("Music", "IGCSE", "IGCSE", "Cambridge IGCSE Music", [
    "Listening and appraising",
    "Performing",
    "Composing",
    "Musical elements and contexts",
    "Set works and world music",
  ], "music"),
  ...mk("Physical Education", "IGCSE", "IGCSE", "Cambridge IGCSE Physical Education", [
    "Anatomy and physiology",
    "Health, fitness and training",
    "Skill acquisition and psychology",
    "Social, cultural and ethical influences",
    "Practical performance in physical activities",
  ], "physical education pe"),

  ...mk("Combined Science", "O Level", "O Level", "Cambridge O Level Combined Science", [
    "Cells and enzymes",
    "Plant and human nutrition",
    "Gas exchange, respiration and transport in humans",
    "Coordination, drugs and reproduction",
    "Genetics, biotechnology and ecology",
    "Chemistry: states of matter and atomic structure",
    "Chemistry: bonding and chemical reactions",
    "Physics: forces, motion and energy",
    "Physics: waves, electricity and magnetism",
  ], "science combined"),
  ...mk("Commerce", "O Level", "O Level", "Cambridge O Level Commerce", [
    "Trade and commerce",
    "Production",
    "Commercial operations",
    "Aids to trade: banking, insurance and advertising",
    "Logistics and communication",
    "Consumer protection and sustainability",
  ], "commerce"),
  ...mk("Accounting", "O Level", "O Level", "Cambridge O Level Accounting", [
    "The fundamentals of accounting",
    "Sources and recording of data",
    "Verification of accounting records",
    "Accounting procedures",
    "Preparation of financial statements",
    "Analysis and interpretation",
    "Accounting principles and policies",
  ], "accounting"),
  ...mk("History", "O Level", "O Level", "Cambridge O Level History", [
    "The nineteenth century: modern nation states, 1848-1914",
    "The twentieth century: international relations since 1919",
    "Revolutions and unification: Italy, Germany and the United States",
    "Empire, expansion and the causes of the First World War",
    "Peace treaties and international relations after 1919",
    "Source analysis and document questions",
  ], "history"),
  ...mk("Geography", "O Level", "O Level", "Cambridge O Level Geography", [
    "Population and settlement",
    "The natural environment",
    "Economic development",
    "Geographical skills and investigations",
  ], "geography"),
  ...mk("Computer Science", "O Level", "O Level", "Cambridge O Level Computer Science", [
    "Data representation",
    "Data transmission",
    "Hardware",
    "Software",
    "The internet and its uses",
    "Automated and emerging technologies",
    "Algorithm design and problem-solving",
    "Programming, databases and Boolean logic",
  ], "computer science"),

  ...mk("Business", "A Level", "A Level", "Cambridge International AS & A Level Business", [
    "Business and its environment: enterprise, structure and size",
    "Business objectives and stakeholders",
    "External influences and business strategy",
    "Human resource management, motivation and management",
    "Marketing",
    "Operations management",
    "Finance and accounting",
  ], "business"),
  ...mk("History", "A Level", "A Level", "Cambridge International AS & A Level History", [
    "Document question and source analysis",
    "Outline study: modern history",
    "Interpretations question",
    "Depth study",
    "Historical interpretations and evidence",
    "Research and essay writing",
  ], "history"),
  ...mk("Geography", "A Level", "A Level", "Cambridge International AS & A Level Geography", [
    "Hydrology and fluvial geomorphology",
    "Atmosphere and weather",
    "Rocks and weathering",
    "Population and settlement dynamics",
    "Global interdependence and economic transition",
    "Advanced physical geography",
    "Advanced human geography and fieldwork skills",
  ], "geography"),
  ...mk("Sociology", "A Level", "A Level", "Cambridge International AS & A Level Sociology", [
    "Socialisation, identity and methods of research",
    "The family",
    "Education",
    "Global development",
    "Sociological theory and perspectives",
    "Research methods and evidence",
  ], "sociology"),
  ...mk("Law", "A Level", "A Level", "Cambridge International AS & A Level Law", [
    "English legal system: principles and sources of law",
    "Machinery of justice and legal personnel",
    "Criminal law: elements of a crime and offences",
    "Sentencing in England and Wales",
    "Law of contract: formation, contents, discharge and remedies",
  ], "law"),
  ...mk("English Language", "A Level", "A Level", "Cambridge International AS & A Level English Language", [
    "Reading and language analysis",
    "Writing for different purposes and audiences",
    "Text types, form and style",
    "Language and society",
    "Language change and child language acquisition",
    "Global English and discourse",
  ], "english language"),
  ...mk("English Literature", "A Level", "A Level", "Cambridge International AS & A Level Literature in English", [
    "Shakespeare and drama",
    "Prose and unseen texts",
    "Poetry and prose",
    "Drama and theatre",
    "Critical appreciation and interpretation",
    "Comparative essay and close reading",
  ], "english literature literature in english"),
  ...mk("Art & Design", "A Level", "A Level", "Cambridge International AS & A Level Art & Design", [
    "Painting and related media",
    "Graphic communication",
    "Three-dimensional design",
    "Textiles and fashion",
    "Photography",
    "Personal investigation and portfolio",
  ], "art and design"),
  ...mk("Music", "A Level", "A Level", "Cambridge International AS & A Level Music", [
    "Listening: compositional techniques and performance practice",
    "Understanding music",
    "Connecting music",
    "Performing",
    "Composing and research report",
  ], "music"),
  ...mk("Drama", "A Level", "A Level", "Cambridge International AS & A Level Drama", [
    "Drama texts and performance",
    "Devising from a stimulus",
    "Acting and scripted performance",
    "Theatre practitioners, traditions and styles",
    "Analysis and evaluation of live theatre",
  ], "drama theatre"),
  ...mk("Media Studies", "A Level", "A Level", "Cambridge International AS & A Level Media Studies", [
    "Media forms and platforms",
    "Media language",
    "Representation",
    "Media industries",
    "Audience",
    "Media texts and contexts",
    "Advanced portfolio and critical reflection",
  ], "media studies"),
  ...mk("Global Perspectives & Research", "A Level", "A Level", "Cambridge International AS & A Level Global Perspectives & Research", [
    "Research, analysis and evaluation",
    "Reflection",
    "Communication",
    "Team project and collaboration",
    "Critical path and research report",
    "Global issues and perspectives",
  ], "global perspectives research"),
  ...mk("Thinking Skills", "A Level", "A Level", "Cambridge International AS & A Level Thinking Skills", [
    "Problem solving: organise information",
    "Problem solving: process information",
    "Problem solving: analyse data",
    "Problem solving: consider wider problems",
    "Critical thinking: evaluate arguments",
    "Critical thinking: reasoning and evidence",
    "Critical thinking: assumptions and conclusions",
    "Problem analysis and solution",
  ], "thinking skills"),

  // ── IB DP — kelengkapan dari Subject Brief resmi (D5) ──────────────────────
  // Unit lama tetap dipertahankan (berguna untuk kohort dengan silabus
  // sebelumnya); unit di bawah menambahkan struktur resmi yang berlaku.
  // Sumber per mapel dicatat di
  // docs/kerja/SUMBER-KATALOG-IB-2026-12-15.md.
  ...mk("Biology", "DP", "IB DP", "2025 — Unity and diversity", [
    "Water",
    "Nucleic acids",
    "Origins of cells",
    "Cell structure",
    "Viruses",
    "Diversity of organisms",
    "Classification and cladistics",
    "Evolution and speciation",
    "Conservation of biodiversity",
  ]),
  ...mk("Biology", "DP", "IB DP", "2025 — Form and function", [
    "Carbohydrates and lipids",
    "Proteins",
    "Membranes and membrane transport",
    "Organelles and compartmentalization",
    "Cell specialization",
    "Gas exchange",
    "Transport",
    "Muscle and motility",
    "Adaptation to environment",
    "Ecological niches",
  ]),
  ...mk("Biology", "DP", "IB DP", "2025 — Interaction and interdependence", [
    "Enzymes and metabolism",
    "Cell respiration",
    "Photosynthesis",
    "Chemical signalling",
    "Neural signalling",
    "Integration of body systems",
    "Defence against disease",
    "Populations and communities",
    "Transfer of energy and matter",
  ]),
  ...mk("Biology", "DP", "IB DP", "2025 — Continuity and change", [
    "DNA replication",
    "Protein synthesis",
    "Mutations and gene editing",
    "Cell and nuclear division",
    "Gene expression",
    "Water potential",
    "Reproduction",
    "Inheritance",
    "Homeostasis",
    "Natural selection",
    "Sustainability and change",
    "Climate change",
  ]),
  ...mk("Biology", "DP", "IB DP", "2025 — Experimental programme", [
    "Practical work",
    "Scientific investigation",
    "Collaborative sciences project",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Structure 1: Models of the particulate nature of matter", [
    "Structure 1.1 — Introduction to the particulate nature of matter",
    "Structure 1.2 — The nuclear atom",
    "Structure 1.3 — Electron configurations",
    "Structure 1.4 — Counting particles by mass: The mole",
    "Structure 1.5 — Ideal gases",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Structure 2: Models of bonding and structure", [
    "Structure 2.1 — The ionic model",
    "Structure 2.2 — The covalent model",
    "Structure 2.3 — The metallic model",
    "Structure 2.4 — From models to materials",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Structure 3: Classification of matter", [
    "Structure 3.1 — The periodic table: Classification of elements",
    "Structure 3.2 — Functional groups: Classification of organic compounds",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Reactivity 1: What drives chemical reactions?", [
    "Reactivity 1.1 — Measuring enthalpy change",
    "Reactivity 1.2 — Energy cycles in reactions",
    "Reactivity 1.3 — Energy from fuels",
    "Reactivity 1.4 — Entropy and spontaneity (Additional higher level)",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Reactivity 2: How much, how fast and how far?", [
    "Reactivity 2.1 — How much? The amount of chemical change",
    "Reactivity 2.2 — How fast? The rate of chemical change",
    "Reactivity 2.3 — How far? The extent of chemical change",
  ]),
  ...mk("Chemistry", "DP", "IB DP", "2025 — Reactivity 3: What are the mechanisms of chemical change?", [
    "Reactivity 3.1 — Proton transfer reactions",
    "Reactivity 3.2 — Electron transfer reactions",
    "Reactivity 3.3 — Electron sharing reactions",
    "Reactivity 3.4 — Electron-pair sharing reactions",
  ]),
  ...mk("Physics", "DP", "IB DP", "2025 — A: Space, time and motion", [
    "A.1 Kinematics",
    "A.2 Forces and momentum",
    "A.3 Work, energy and power",
    "A.4 Rigid body mechanics (HL only)",
    "A.5 Galilean and special relativity (HL only)",
  ]),
  ...mk("Physics", "DP", "IB DP", "2025 — B: The particulate nature of matter", [
    "B.1 Thermal energy transfers",
    "B.2 Greenhouse effect",
    "B.3 Gas laws",
    "B.4 Thermodynamics (HL only)",
    "B.5 Current and circuits",
  ]),
  ...mk("Physics", "DP", "IB DP", "2025 — C: Wave behaviour", [
    "C.1 Simple harmonic motion",
    "C.2 Wave model",
    "C.3 Wave phenomena",
    "C.4 Standing waves and resonance",
    "C.5 Doppler effect (HL only)",
  ]),
  ...mk("Physics", "DP", "IB DP", "2025 — D: Fields", [
    "D.1 Gravitational fields",
    "D.2 Electric and magnetic fields",
    "D.3 Motion in electromagnetic fields",
    "D.4 Induction (HL only)",
  ]),
  ...mk("Physics", "DP", "IB DP", "2025 — E: Nuclear and quantum physics", [
    "E.1 Structure of the atom",
    "E.2 Quantum physics",
    "E.3 Radioactive decay",
    "E.4 Fission",
    "E.5 Fusion and stars",
  ]),
  ...LANGUAGE_B_TOPICS,
  ...mk("Theory of Knowledge", "DP", "IB DP", "2022 — Core theme", [
    "Knowledge and the knower",
  ]),
  ...mk("Theory of Knowledge", "DP", "IB DP", "2022 — Optional themes", [
    "Knowledge and technology",
    "Knowledge and language",
    "Knowledge and politics",
    "Knowledge and religion",
    "Knowledge and indigenous societies",
  ]),
  ...mk("Theory of Knowledge", "DP", "IB DP", "2022 — Areas of knowledge", [
    "History",
    "The human sciences",
    "The natural sciences",
    "The arts",
    "Mathematics",
  ]),
];

// ─── Kelompok mapel setara + alias ke nama indeks topik ─────────────────────
//
// Tujuan: setiap nama mapel yang BISA DIPILIH di layar (lihat `lib/ibSubjects.ts`)
// dapat diterjemahkan ke nama mapel yang ADA di indeks topik ini. Daftar ini
// sengaja eksplisit (bukan cocok-kira) supaya keputusan "mapel X memakai topik
// mapel Y" bisa ditinjau manusia — dan dijaga oleh
// `src/__tests__/topicCoverage.test.ts`, yang gagal begitu ada mapel baru tanpa
// pemetaan.
//
// Aturan penambahan entri — PENTING, gampang salah:
//   * satu `key` = satu nama mapel di indeks topik atas (mis. `"English A"`,
//     `"AP Calculus AB"`), supaya himpunan hasilnya tepat. `key` boleh berupa
//     nama yang ditulis dalam bentuk sudah-dinormalisasi (huruf kecil, tanpa
//     "&"/tanda baca) — kunci pencariannya tetap `normalizeSubject(key)`.
//   * `aka` = penulisan lain untuk mapel yang SAMA. Setiap `aka` juga dicari
//     lewat bentuk normalisasinya, jadi tulisan seperti `"AP Precalculus"`
//     (→ `"ap precalculus"`) HARUS didaftarkan apa adanya; menulis
//     `"Precalculus"` saja tidak akan cocok karena normalisasi tidak
//     memindahkan urutan kata. `src/__tests__/topicCoverage.test.ts`
//     memverifikasi setiap `aka` benar-benar berfungsi.
//   * JANGAN menautkan mapel berbeda bidang hanya karena "berdekatan"
//     (mis. "Global Politics" ⇸ "History"): salah topik lebih berbahaya daripada
//     kosong. Mapel yang belum punya topik harus tetap KOSONG supaya terlihat.
const TOPIC_SUBJECT_ALIASES: ReadonlyArray<{ key: string; aka: readonly string[] }> = [
  { key: "Mathematics", aka: ["Math", "Maths", "Additional Mathematics", "Additional Math", "International Mathematics", "Mathematics AA", "Mathematics AI", "Math AA", "Math AA HL", "Math AA SL", "Math AI HL", "Math AI SL", "Further Mathematics"] },
  // "Matematika" SENGAJA dipisah dari "Mathematics": keduanya mapel berbeda di
  // aplikasi (kurikulum nasional vs IB/Cambridge). Menggabungkannya membuat satu
  // himpunan alias memuat entri dua kurikulum sekaligus — dan begitu ada satu
  // entri nyasar, hard-filter kurikulum ikut membocorkannya (terbukti: murid
  // Nasional dapat topik "Mathematics · MYP 1").
  { key: "Matematika", aka: ["Matematika Nasional", "Matematika SMA", "Matematika SMP"] },
  { key: "Sciences", aka: ["Science", "IPA", "Combined Science", "Coordinated Sciences", "Physical Science", "General Science"] },
  // Alias nama Indonesia untuk Fisika/Kimia/Biologi/Ekonomi/Geografi/Sejarah/
  // Informatika SENGAJA TIDAK ada di sini — ketujuhnya punya kunci indeks sendiri
  // di blok "Nasional" di bawah. Lihat catatan di sana.
  { key: "Biology", aka: ["Biology SL", "Biology HL"] },
  { key: "Chemistry", aka: ["Chemistry SL", "Chemistry HL"] },
  { key: "Physics", aka: ["Physics SL", "Physics HL"] },
  { key: "Economics", aka: [] },
  { key: "Akuntansi", aka: ["Accounting"] },
  { key: "Business Management", aka: ["Business", "Business Studies", "Business and Management", "Business Management SL", "Business Management HL"] },
  { key: "History", aka: [] },
  { key: "Geography", aka: [] },
  { key: "Sosiologi", aka: [] },
  { key: "Psychology", aka: ["Psikologi", "Psychology SL", "Psychology HL"] },
  { key: "Computer Science", aka: ["ICT", "Information Technology", "Information and Communication Technology", "Computer Science SL", "Computer Science HL"] },
  { key: "Environmental Systems & Societies", aka: ["ESS", "Environmental Management"] },
  { key: "Theory of Knowledge", aka: ["TOK", "Global Perspectives", "Global Perspectives and Research", "Thinking Skills"] },
  { key: "Extended Essay", aka: ["EE"] },
  { key: "CAS", aka: [] },
  // Rumpun bahasa & sastra dipisah per mapel indeks supaya hasilnya tidak
  // tercampur antar-kurikulum (mis. "English Literature" O Level ⇸ "English" IGCSE).
  { key: "English", aka: ["English Language", "English Language and Literature", "English Literature", "English Literature and Language", "English B", "English B SL", "English B HL"] },
  { key: "English A", aka: ["English A Literature", "English A Lang and Lit", "English Literature and Performance"] },
  { key: "Bahasa Indonesia", aka: ["Indonesian"] },
  { key: "Bahasa Indonesia Cambridge", aka: [] },
  { key: "Bahasa Indonesia B", aka: ["Bahasa Indonesia A", "Bahasa Indonesia ab initio"] },
  { key: "Bahasa Inggris", aka: [] },
  { key: "Mandarin B", aka: ["Mandarin", "Chinese B", "Mandarin ab initio"] },
  { key: "French B", aka: ["French", "Francais", "French ab initio"] },
  { key: "Spanish B", aka: ["Spanish", "Espanol", "Spanish ab initio"] },
  // ── Kelompok mapel MYP yang katalognya baru diisi (PEKERJAAN §4 #3).
  //
  // `key` = nama yang dipakai pemilih mapel MYP di `lib/ibSubjects.ts`, jadi
  // pencocokan tidak bergantung pada jalan "kata pertama" (`resolveSubjectAliases`
  // langkah 3) yang bisa jatuh ke mapel lain. Nama resmi MYP didaftarkan sebagai
  // `aka` supaya pencarian dengan nama resmi pun menemukan katalognya.
  //
  // Atribusi alias yang menjaga batas kurikulum: "Penjaskes" dan "PJOK" SENGAJA
  // TIDAK didaftarkan di sini. Keduanya nama mapel NASIONAL (`NATIONAL_GROUPS`),
  // dan kurikulumnya berbeda; mendaftarkannya di sini membuat murid Nasional
  // menerima topik MYP — persis kesalahan yang pernah terjadi pada "Matematika"
  // (lihat catatan di blok alias di atas). Katalog Penjaskes Nasional masuk ke
  // kelompoknya sendiri.
  //
  // Catatan "Sciences": `key` itu SUDAH ada di atas (alias IPA/Combined Science).
  // Kelompok mapel MYP-nya sendiri tidak perlu entri baru — katalog "Sciences"
  // kini memuat level MYP 1–MYP 5.
  { key: "Language & Literature", aka: ["Language and Literature", "Language A", "Bahasa & Sastra"] },
  { key: "Language Acquisition", aka: ["Language B", "Language Acquisition MYP", "Bahasa Asing"] },
  { key: "Individuals & Societies", aka: ["Individuals and Societies", "Humanities", "IPS"] },
  { key: "Arts", aka: ["Art", "Art and Design"] },
  { key: "PHE", aka: ["Physical and Health Education", "Physical Education"] },
  { key: "Design", aka: ["Design MYP", "Desain"] },
  // ── Kelompok mapel DP yang katalognya baru diisi (PEKERJAAN §4 #3, putaran 2).
  //
  // `key` = nama yang dipakai pemilih mapel DP di `lib/ibSubjects.ts`. Nama resmi
  // silabus didaftarkan sebagai `aka` supaya pencarian dengan nama resmi pun
  // menemukan katalognya.
  //
  // Atribusi alias yang SENGAJA tidak dipakai (supaya tidak ada kata sepemakan
  // yang menarik mapel dari kurikulum lain, seperti "seni"/"penjaskes" di MYP):
  //   * "Politics" tidak didaftarkan untuk Global Politics — kata itu bisa
  //     bertabrakan dengan Sejarah/PKn ketika kelak katalognya ditambahkan.
  //   * "Seni" tidak didaftarkan untuk Visual Arts (mapel Seni Budaya Nasional).
  //   * "Penjaskes"/"PJOK" tidak didaftarkan untuk SEHS (mapel Nasional).
  //     "Sports Science" dan "Physical Education" didaftarkan karena keduanya
  //     memang nama lain SEHS di negara berbahasa Inggris.
  { key: "Philosophy", aka: ["Filsafat", "Philosophy SL", "Philosophy HL"] },
  { key: "Global Politics", aka: ["Politik Global", "Global Politics SL", "Global Politics HL"] },
  { key: "Digital Society", aka: ["Masyarakat Digital", "Digital Society SL", "Digital Society HL"] },
  { key: "Design Technology", aka: ["Design and Technology", "DT", "Teknologi Desain"] },
  { key: "SEHS", aka: ["Sports, Exercise and Health Science", "Sports Science", "Physical Education", "Ilmu Olahraga"] },
  { key: "Visual Arts", aka: ["Visual Art", "Seni Visual", "Visual Arts SL", "Visual Arts HL"] },
  { key: "Music", aka: ["Musik", "Music SL", "Music HL"] },
  { key: "Theatre", aka: ["Theater", "Theatre Arts", "Teater", "Theatre SL", "Theatre HL"] },
  { key: "Film", aka: ["Film SL", "Film HL", "Sinematografi"] },
  { key: "Dance", aka: ["Tari", "Dance SL", "Dance HL"] },
  // ── AP: nama mapel AP harus didaftarkan apa adanya.
  //
  // `key` di sini adalah NAMA MAPEL AP yang benar-benar ada di indeks (mis.
  // "AP Calculus AB"), dan `aka` berisi mapel AP lain yang materinya setara pada
  // level AP yang sama. Bentuk "ap …" dipertahankan agar tidak bertabrakan
  // dengan anak kunci "tanpa kode" milik IB/Cambridge — mis. alias
  // `"AP Computer Science Principles"` pada kunci `"Computer Science"` akan
  // MENEKAN pencarian "Computer Science" dan menghilangkan topik DP-nya.
  { key: "AP Calculus AB", aka: ["AP Calculus BC", "AP Precalculus"] },
  { key: "AP Physics 1", aka: ["AP Physics 2", "AP Physics C Mechanics", "AP Physics C Electricity and Magnetism"] },
  { key: "AP World History: Modern", aka: ["AP European History", "AP Human Geography"] },
  { key: "AP US History", aka: ["AP US Government and Politics", "AP Comparative Government and Politics"] },
  { key: "AP English Language & Composition", aka: ["AP English Literature and Composition"] },
  { key: "AP Biology", aka: ["AP Environmental Science"] },
  { key: "AP Computer Science A", aka: ["AP Computer Science Principles"] },
  // ── Nasional: kunci indeks SENDIRI untuk tujuh mapel (C3, 2026-10-17) ───────
  //
  // **Cacat yang ditutup, dan kenapa tidak terlihat selama ini.** Tujuh mapel
  // Nasional — Fisika · Kimia · Biologi · Ekonomi · Geografi · Sejarah ·
  // Informatika — dulu HANYA terdaftar sebagai alias nama Inggrisnya
  // (`Fisika` → `Physics`, `Sejarah` → `History`, `Informatika` →
  // `Computer Science`, dst). Akibatnya pencarian topik untuk murid Nasional
  // menghasilkan himpunan {Physics}, lalu `curriculumLevelFilter("National")`
  // menolak seluruh entri berlevel MYP/DP/IGCSE — sehingga daftarnya **kosong**,
  // padahal katalog Nasional untuk ketujuh mapel itu sempat bertambah.
  //
  // Pola kegagalan ini sudah tercatat di berkas ini untuk "Matematika" (lihat
  // catatan di blok atas dan audit P0): nama Indonesia yang ditautkan ke mapel
  // internasional membuat murid Nasional menerima topik MYP, ATAU — sesudah
  // filter kurikulum diperketat — tidak menerima apa pun. Keduanya salah.
  //
  // Karena itu ketujuhnya sekarang punya `key` sendiri, persis seperti
  // "Matematika" dan "Sosiologi" yang sudah begitu. Alias Indonesia pada mapel
  // internasional di atas **dihapus** supaya tidak ada dua jalan yang bersaing;
  // "Biology SL/HL" dan "Physics SL/HL" tetap ada, jadi pencarian dengan nama
  // resmi DP tidak terpengaruh.
  { key: "Fisika", aka: [] },
  { key: "Kimia", aka: [] },
  { key: "Biologi", aka: [] },
  { key: "Ekonomi", aka: [] },
  { key: "Geografi", aka: [] },
  { key: "Sejarah", aka: [] },
  { key: "Fisika", aka: [] },
];

/**
 * Semua nama mapel yang MUNGKIN muncul di indeks topik — dipakai test penjaga
 * cakupan supaya setiap mapel pada `lib/ibSubjects.ts` terbukti tertaut atau
 * terdaftar sadar sebagai "belum punya topik".
 */
export const TOPIC_INDEX_SUBJECTS: ReadonlySet<string> = new Set(
  TOPIC_SUBJECT_ALIASES.map((g) => g.key),
);

/**
 * Peta penulisan → himpunan nama mapel indeks. Dibangun otomatis dari
 * `TOPIC_SUBJECT_ALIASES`, jadi menggabungkan nama kembar yang dulu terpisah
 * (audit T-08): `ESS` ≡ `Environmental Systems & Societies`, `TOK` ≡
 * `Theory of Knowledge`, `Math` ≡ `Mathematics`.
 */
const SUBJECT_ALIASES: Readonly<Record<string, readonly string[]>> = (() => {
  const buckets = new Map<string, Set<string>>();
  const add = (writing: string, target: string) => {
    const k = normalizeSubject(writing);
    if (!k) return;
    const bucket = buckets.get(k) ?? new Set<string>();
    bucket.add(target);
    buckets.set(k, bucket);
  };
  for (const { key, aka } of TOPIC_SUBJECT_ALIASES) {
    add(key, key);
    for (const alt of aka) add(alt, key);
  }
  const out: Record<string, readonly string[]> = {};
  for (const [k, v] of buckets) out[k] = [...v];
  return out;
})();

/**
 * Nama-nama mapel indeks yang cocok dengan satu nama mapel pilihan pengguna.
 *
 * Urutan percobaan:
 *   1. penulisan lengkap yang sudah dinormalisasi — "Math AA HL" → {Math AA HL, Mathematics},
 *   2. tanpa kode silabus/level — "Mathematics (0580)" → "mathematics",
 *   3. sebagai jalan terakhir: kata sebelum kode — "Additional Mathematics (0606)" → "additional mathematics".
 * Bila ketiganya meleset, kembalikan kata-dasar apa adanya (tanpa terjemahan),
 * sehingga mapel tanpa topik tetap tampil KOSONG dan jujur — bukan dipaksa
 * mencocokkan mapel lain.
 */
export function resolveSubjectAliases(subject: string): string[] {
  // Kode Cambridge 0538/3026 adalah Bahasa Indonesia sebagai bahasa asing;
  // pisahkan dari mapel Nasional "Bahasa Indonesia" yang bernama sama (K16).
  if (/^bahasa indonesia \((0538|3026)\)$/i.test(subject.trim())) {
    return ["Bahasa Indonesia Cambridge"];
  }
  const key = normalizeSubject(subject);
  if (!key) return [];
  const direct = SUBJECT_ALIASES[key];
  if (direct) return [...direct];

  const base = key.includes("(") ? normalizeSubject(key.split("(")[0]) : null;
  if (base && SUBJECT_ALIASES[base]) return [...SUBJECT_ALIASES[base]];

  const sub = key.split(" ")[0];
  if (sub && sub !== key && SUBJECT_ALIASES[sub]) return [...SUBJECT_ALIASES[sub]];

  return [key];
}

// ─── Search function ────────────────────────────────────────────────────────

/**
 * Catatan tambahan hasil pencarian topik.
 *
 * `offLevelFallback === true` berarti: tidak ada satu pun topik pada level
 * kurikulum murid, sehingga hasil yang dikembalikan berasal dari level KURIKULUM
 * LAIN. Sebelum P0 (audit T-03) kondisi ini tidak pernah dilaporkan — pengguna
 * melihat daftar yang tampak normal lalu mencatat topik level lain ke sesinya.
 * Pemanggil WAJIB memberi tahu pengguna dan meminta persetujuan sebelum memakai
 * hasil ini.
 */
export interface TopicSearchMeta {
  /** Subject yang SEDANG disaring (hasil alias), untuk ditampilkan bila kosong. */
  resolvedSubjects: string[];
  /** Level yang diinginkan (mis. "IGCSE", "MYP 3-4"), null bila kurikulum tak dikenal. */
  targetLevel: string | null;
  /** Ada hasil pada level murid → tidak perlu tawaran level lain. */
  inLevel: boolean;
  /** Hasil berasal dari level lain (lihat catatan di atas). */
  offLevelFallback: boolean;
  /** Level-level lain yang punya hasil, terurut dari yang paling relevan. */
  otherLevels: string[];
}

export interface TopicSearchResponse {
  results: TopicEntry[];
  meta: TopicSearchMeta;
}

/**
 * Pencarian topik untuk layar Catat Sesi — memakai alias mapel
 * (`resolveSubjectAliases`) dan TIDAK memakai fallback lintas-level yang senyap.
 *
 * Aturan yang berlaku sejak P0 (audit T-01…T-04):
 *   * mapel diketahui → hasil hanya boleh berasal dari mapel itu (aliasnya).
 *     Sebelumnya kecocokan kata longgar membuat kueri "power" pada mapel
 *     "Global Politics" mengembalikan topik turunan Matematika.
 *   * level kurikulum murid adalah hard-filter. Bila kosong, hasil level lain
 *     dikembalikan HANYA sebagai tawaran eksplisit (`meta.offLevelFallback`),
 *     bukan disamarkan sebagai hasil normal.
 *   * tidak ada kurikulum → tanpa hard-filter (perilaku lama dipertahankan).
 */
export function searchTopicsExpanded(
  query: string,
  opts: { subject?: string; grade?: string; curriculum?: string } = {},
): TopicSearchResponse {
  const empty: TopicSearchResponse = {
    results: [],
    meta: {
      resolvedSubjects: opts.subject ? resolveSubjectAliases(opts.subject) : [],
      targetLevel: targetLevelFor(opts.curriculum, opts.grade),
      inLevel: false,
      offLevelFallback: false,
      otherLevels: [],
    },
  };
  if (!query || !query.trim()) return empty;
  const q = query.trim().toLowerCase();

  // Himpunan nama mapel indeks yang cocok dengan pilihan pengguna.
  const allowedSubjects = opts.subject
    ? new Set(resolveSubjectAliases(opts.subject).map((s) => normalizeSubject(s)))
    : null;

  const target = targetLevelFor(opts.curriculum, opts.grade);
  const levelOk = curriculumLevelFilter(opts.curriculum, opts.grade);

  // Family prefix untuk bonus "satu kurikulum, beda kelas" (mis. SMA 10 vs SMA 11).
  const familyOf = (level: string): string => {
    const l = level.toLowerCase();
    if (l.startsWith("myp")) return "myp";
    if (l.startsWith("smp")) return "smp";
    if (l.startsWith("sma")) return "sma";
    if (l.startsWith("cambridge lower secondary stage ")) return "cambridge lower secondary";
    if (l === "dp") return "dp";
    if (l === "igcse") return "igcse";
    if (l === "ap") return "ap";
    if (l.startsWith("a level")) return "a level";
    if (l.startsWith("o level")) return "o level";
    return l;
  };

  const scored = IB_TOPICS.map((t) => {
    const tLow = t.topic.toLowerCase();
    const uLow = t.unit.toLowerCase();
    const sLow = t.subject.toLowerCase();
    const aLow = (t.aliases ?? "").toLowerCase();
    const lLow = t.level.toLowerCase();

    // Content match
    const topicScore   = tLow.includes(q) ? 15 : 0;
    const unitScore    = uLow.includes(q) ? 8  : 0;
    const aliasScore   = aLow.includes(q) ? 5  : 0;
    const subjInQuery  = sLow.includes(q) ? 3  : 0;
    const contentScore = topicScore + unitScore + aliasScore + subjInQuery;
    if (contentScore === 0) return { entry: t, score: 0 };

    // Penyaringan/bonus mapel. Saat mapel diketahui, hasil mapel lain TIDAK
    // diikutkan sama sekali (sebelumnya hanya diberi bonus lebih kecil, sehingga
    // topik mapel lain tetap lolos ke daftar saran — audit T-04).
    let subjectBonus = 0;
    if (allowedSubjects) {
      if (allowedSubjects.has(normalizeSubject(sLow))) subjectBonus = 25;
      else return { entry: t, score: 0 };
    }

    // Grade-level relevance bonus — prioritize student's grade
    let gradeBonus = 0;
    if (target) {
      const targetLow = target.toLowerCase();
      if (lLow === targetLow) {
        gradeBonus = 30; // exact grade match
      } else if (familyOf(lLow) === familyOf(targetLow)) {
        gradeBonus = 8;  // same curriculum family, different grade
      }
    }

    return { entry: t, score: contentScore + subjectBonus + gradeBonus };
  })
  .filter(x => x.score > 0);

  // Hard-filter kurikulum. Bila kosong, JANGAN diam-diam pakai level lain —
  // laporkan lewat meta supaya UI menawarkannya secara eksplisit (audit T-03).
  const byCurriculum = levelOk ? scored.filter(x => levelOk(x.entry.level)) : scored;
  const usingFallback = byCurriculum.length === 0 && scored.length > 0;
  const final = byCurriculum.length > 0 ? byCurriculum : scored;

  const sorted = final.sort((a, b) => b.score - a.score);
  const otherLevels = usingFallback
    ? [...new Set(sorted.map((x) => x.entry.level))].slice(0, 4)
    : [];

  return {
    results: sorted.slice(0, 12).map(x => x.entry),
    meta: {
      resolvedSubjects: opts.subject ? resolveSubjectAliases(opts.subject) : [],
      targetLevel: target,
      inLevel: byCurriculum.length > 0,
      offLevelFallback: usingFallback,
      otherLevels,
    },
  };
}

/** Versi ringkas (hanya hasil) — untuk pemanggil yang tidak butuh meta. */
export function searchTopics(
  query: string,
  opts: { subject?: string; grade?: string; curriculum?: string } = {},
): TopicEntry[] {
  return searchTopicsExpanded(query, opts).results;
}

// ─── Topic browser (grade-filtered chip groups) ─────────────────────────────

export interface TopicGroup { unit: string; topics: TopicEntry[]; }

/**
 * Daftar topik yang dikelompokkan per unit (bab) untuk mapel yang SEDANG dipakai
 * murid — sumber "pilih dari daftar", bukan "cari kalau ingat".
 *
 * Sejak P0 memakai `normalizeSubject()`, sehingga mapel ber-kode Cambridge
 * ("Mathematics (0580)") dan nama kembar (ESS/TOK/Math) ikut terjangkau.
 */
export function browseTopicsForSubjects(
  subjects: string[],
  studentLevel?: string,
  curriculum?: string,
  maxGroups = 8,
): TopicGroup[] {
  if (subjects.length === 0) return [];

  const resolvedSubjects = new Set<string>();
  for (const s of subjects) {
    for (const alias of resolveSubjectAliases(s)) {
      resolvedSubjects.add(normalizeSubject(alias));
    }
  }

  const target = targetLevelFor(curriculum, studentLevel);
  const levelOk = curriculumLevelFilter(curriculum, studentLevel);

  const scored = IB_TOPICS
    .filter((t) => resolvedSubjects.has(normalizeSubject(t.subject)))
    .filter((t) => (levelOk ? levelOk(t.level) : true))
    .map((t) => {
      let score = 1;
      // If student has a known grade, prioritize grade-matched topics
      if (target) {
        const lLow = t.level.toLowerCase();
        if (lLow === target.toLowerCase()) {
          score = 20;
        } else if (
          lLow.includes("myp") || lLow.includes("dp") || lLow.includes("igcse") ||
          lLow.includes("smp") || lLow.includes("sma") || lLow.includes("ap") ||
          lLow.includes("cambridge lower secondary") ||
          lLow.includes("a level") || lLow.includes("o level")
        ) {
          score = 3;  // still show, but deprioritized
        }
      }
      return { entry: t, score };
    });

  const unitMap = new Map<string, { total: number; topics: TopicEntry[] }>();
  for (const { entry, score } of scored) {
    // Build a composite key: unit + grade label to separate same unit names across grades
    const key = `${entry.gradeLabel} › ${entry.unit}`;
    const g = unitMap.get(key) ?? { total: 0, topics: [] };
    g.total += score;
    g.topics.push(entry);
    unitMap.set(key, g);
  }

  return Array.from(unitMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, maxGroups)
    .map(([unit, { topics }]) => ({ unit, topics }));
}

// ─── Grade helpers ──────────────────────────────────────────────────────────

/**
 * Label jenjang murid dari kolom `grade` (mis. "Grade 8" → "MYP 3-4 / Grade 8-9").
 * Dipakai layar Catat Sesi untuk menjelaskan level topik mana yang sedang
 * diprioritaskan pada pencarian topik.
 */
export function getStudentGradeLabel(studentLevel?: string): string | null {
  const level = inferMypLevel(studentLevel);
  return level ? gradeLabelFromLevel(level) : null;
}
