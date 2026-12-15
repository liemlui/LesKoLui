> **Diarsipkan 2026-12-15.** Dokumen ini bersifat historis dan tidak lagi menjadi acuan aktif; isi dibekukan. Pengganti: [PEKERJAAN.md](../kerja/PEKERJAAN.md) dan [ATURAN-AI.md](../kerja/ATURAN-AI.md).

# TASK-05 — Rombak Keuangan (5 mekanisme → 1 daftar, 4 tab → 1 layar)

> **STATUS:** `todo`
> **PEMILIK:** agen AI
> **DIBUAT:** 2026-09-25 · **Portret dokumen:** v1.75.1 (angka mutakhir lewat `npm run measure`)
> **PERKIRAAN:** 8 langkah × 30–50 menit
> **INDUK:** [`TASK-03-blueprint-uiux.md`](TASK-03-blueprint-uiux.md) · **KONTRAK:** [`arsitektur/11`](../arsip/arsitektur/11-uiux-ai-cost-dan-privasi.md) §K1
> **BACA DULU:** [`ATURAN-AI.md`](../kerja/ATURAN-AI.md) — kontrak kerja, keputusan terkunci, daftar larangan
> **PRASYARAT:** [`TASK-04`](TASK-04-fondasi-visual.md) (token + primitif), [`TASK-08`](TASK-08-satu-pintu-uang.md) (uang tertutup)
> **LAMPIRAN VISUAL:** [`docs/mockups/uang-2026-09-24.html`](../mockups/uang-2026-09-24.html)

## 0. Cara pakai berkas ini

- **Satu langkah per putaran.** Langkah 1–3 murni **fungsi + tes** (tanpa UI). Jangan lompat ke UI
  sebelum fungsinya hijau — justru itu yang membuat tugas ini bisa dipercaya.
- Perubahan terbesar ada di langkah 6 (layar Uang). Kerjakan hanya setelah 1–5 lulus.
- **Angka tidak boleh berubah.** Kalau jumlah "belum ditagih" berbeda dari `RingkasanTab` sekarang,
  langkah itu salah — bukan "perbaikan".

**Perintah verifikasi standar (dari `les-ko-lui/`):**

```powershell
npx tsc -b        # harapan: tanpa keluaran
npx eslint src    # harapan: tanpa keluaran
npm test          # harapan: 561+ lulus, 0 gagal
npm run build     # harapan: built + dist/sw.js
npm run e2e       # harapan: lulus
```

## 1. Tujuan & definisi selesai

Keuangan adalah bagian yang paling perlu dirombak (keputusan pemilik, 2026-09-25). Keadaannya sekarang
bertumpuk, bukan tumbuh: **4 tab**, **6 blok** di `RingkasanTab`, **5 mekanisme tagih**, **2 UI berbeda**
untuk tagihan paket, **tabel 8 kolom** di `RekapTab`, dan `FinancePipelineBoard` 6 langkah yang berpindah
lintas rute. Bahkan layar perlu menjelaskan cakupan tab-nya sendiri (`TAB_SCOPE`, `Payments.tsx:34`) —
tanda arsitektur informasinya sudah tidak bisa menjelaskan diri.

**Selesai berarti:**

- [ ] **4 tab → 1 layar** (Uang) dengan 3 blok tetap: Ringkasan AI · Perlu ditagih · Bulan ini
- [ ] **5 mekanisme tagih → 1 daftar** `BarisTagihan`, mekanisme tampil sebagai label (`mode` + `cakupan`)
- [ ] `FinancePipelineBoard` **di-redesign** (board + list, tap-driven) dan hidup **di dalam blok "Perlu ditagih"** — *amandemen 2026-10-01 (Q3), sebelumnya "dibubarkan"*
- [ ] `RekapTab` 8 kolom → 3 kolom + "lihat lengkap"
- [ ] Navigasi bawah: **5 pintu + FAB → 3 pintu + 1 aksi di nav**
- [ ] AI **hanya** memilih & mengurutkan; jumlah rupiah dihitung aturan
- [ ] Semua angka **sama** dengan sebelum rombak (tanpa AI, fallback lokal tetap lengkap)

## 2. Kondisi awal (angka nyata, 2026-09-25)

| Berkas | Baris | Masalah |
|---|---:|---|
| `src/screens/Payments.tsx` | 250 | 4 tab + header menjelaskan cakupan sendiri |
| `src/screens/payments/RingkasanTab.tsx` | 751 | **6 blok**: Perlu tindakan · Arus kas · Status invoice · Kesehatan penagihan · Anomali AI · Analitik |
| `src/screens/payments/TagihanTab.tsx` | 794 | 5 bucket status + 2 UI mekanisme + 2 modal bantuan |
| `src/screens/payments/RekapTab.tsx` | 253 | tabel **8 kolom** di HP |
| `src/screens/payments/PengeluaranTab.tsx` | — | tetap dipakai, jadi sub-layar |
| `src/screens/payments/FinancePipelineBoard.tsx` | — | 6 langkah lintas rute (`create-report`→`mark-paid`) |

**Sumber data yang sudah ada (jangan buat query baru sebelum memeriksa daftar ini):**

```ts
// src/db/repos/paymentRepo.ts
listPayments(month?)                       // semua tagihan
listSessionCountBillingProgress()          // paket per-pertemuan
getCashSummary(months: string[])           // { bulan, sesi, jam, pendapatan, realisasi, piutang, pengeluaran, laba }
markPaymentTransferredById(id, method?, paidAt?)
markPaymentUnpaidById(id)
updatePaymentAmountById(id, totalCost)
createSessionCountInvoice(studentId, options)
cancelSessionCountInvoice(paymentId)
syncReportPayment(studentId, month)
getPaymentByReport(reportId)
```

**Tipe yang dipakai apa adanya** (`src/db/types.ts`):

```ts
export type PaymentStatus = "UNPAID" | "PAID";                    // baris 27
export type PaymentSource = "auto" | "manual";                    // baris 28
export type BillingPolicy = "monthly" | "session_count" | "manual"; // baris 30

export interface Payment {                                        // baris 372
  id: string; studentId: string; month: string; totalCost: number;
  status: PaymentStatus; source?: PaymentSource;
  dueAt?: string; paidAt?: string; method?: string;
  reportId?: string; periodStart?: string; periodEnd?: string; createdAt?: string;
}

export interface SessionCountBillingProgress {                    // paymentRepo.ts:272
  studentId: string; studentName: string;
  targetCount: number; unbilledCount: number; readyBatchCount: number;
  nextBatchSessions: Session[]; nextBatchTotal: number; nextBatchHours: number;
  pendingBillingPolicy?: "monthly" | "manual";
}
```

## 3. Urutan langkah

### Langkah 1 — Tipe `BarisTagihan` + pembangun murni (tanpa UI)

**Tujuan:** ada satu model untuk lima mekanisme tagih, tanpa menyentuh IndexedDB.

**Berkas baru:** `src/lib/financeRows.ts`

**Kontrak (salin apa adanya — tipe ini jadi bahasa bersama seluruh tugas):**

```ts
import type { Payment, SessionCountBillingProgress, Student } from "../db/types";

/** Asal-usul baris — inilah yang menyatukan 5 mekanisme tagih. */
export type BarisTagihanAsal =
  | "laporan"      // MonthlyReport final siap ditagih  → mekanisme "laporan perkembangan"/bulanan
  | "paket"        // SessionCountBillingProgress       → mekanisme "per pertemuan"
  | "terbit"       // Payment sudah terbit & belum lunas
  | "manual";      // Payment yang dibuat tutor sendiri

/** Keadaan baris, dari sudut pandang tutor (bukan status DB mentah). */
export type BarisTagihanKeadaan =
  | "siap-ditagih"   // belum ada invoice, boleh diterbitkan sekarang
  | "terkirim"       // invoice terbit, belum jatuh tempo
  | "lewat"          // invoice terbit, sudah lewat dueAt
  | "lunas";

export interface BarisTagihan {
  /** Kunci unik untuk React; stabil antar render. */
  key: string;
  studentId: string;
  studentName: string;
  amount: number;                 // rupiah — DIHITUNG ATURAN, bukan AI
  asal: BarisTagihanAsal;
  keadaan: BarisTagihanKeadaan;
  /** Label manusia untuk mekanisme, mis. "Laporan Agt 2026" / "Paket 8 / 12 · siklus 10 Okt". */
  mode: string;
  /** Rentang yang dicakup, mis. "1–31 Agu 2026". */
  cakupan: string;
  /** Umur tagihan dalam hari. Negatif = belum jatuh tempo. undefined = belum diterbitkan. */
  umurHari?: number;
  dueAt?: string;
  /** Sumber yang bisa diklik: id Payment / MonthlyReport / murid. */
  refs: { paymentId?: string; reportId?: string; sessionIds?: string[] };
  /** Aksi yang tersedia untuk baris ini — dipakai UI langsung, tanpa logika di komponen. */
  aksi: Array<"terbitkan" | "kirim-wa" | "tandai-lunas" | "ubah-jumlah" | "batalkan" | "rincian">;
}

/** Susun seluruh baris tagihan dari data yang sudah dimuat layar. */
export function buildTagihanRows(input: {
  payments: readonly Payment[];
  students: readonly Student[];
  /** Hasil `listAllReports()` — laporan final yang belum punya Payment. */
  reports: readonly {
    id: string; studentId: string; month: string; totalCost: number;
    status?: "draft" | "confirmed";
    billingMode?: "monthly" | "session_count" | "manual";
    periodStart?: string; periodEnd?: string;
  }[];
  /** Hasil `listSessionCountBillingProgress()`. */
  packages: readonly SessionCountBillingProgress[];
}): BarisTagihan[];

/** Urutkan: paling mendesak dulu. Aturan tetap, bukan selera AI. */
export function sortTagihanRows(rows: readonly BarisTagihan[]): BarisTagihan[];
```

**Aturan urutan (tulis sebagai fungsi, jangan inline di komponen):**

1. `keadaan === "lewat"` menurun berdasarkan `umurHari`
2. `keadaan === "siap-ditagih"`
3. `keadaan === "terkirim"` menaik berdasarkan `dueAt`
4. `keadaan === "lunas"` — selalu di bawah, dan **dipotong** dari daftar utama (lihat Langkah 6)

**Selesai bila:** fungsi murni, **tanpa impor Dexie**, dan menghitung ulang jumlah yang sama dengan
`RingkasanTab` sekarang untuk data yang sama.

**Verifikasi:** perintah standar §0 + `npm test -- financeRows`.

---

### Langkah 2 — Tes pembangun (bukti angka tidak berubah)

**Tujuan:** membuktikan `buildTagihanRows` menghasilkan **angka & cakupan yang identik** dengan
perilaku `Payments.tsx` + `TagihanTab` sekarang.

**Berkas baru:** `src/__tests__/financeRows.test.ts`

**Tes wajib (minimal):**

| # | Kasus | Harapan |
|---|---|---|
| T1 | Laporan `confirmed`, `totalCost > 0`, `billingMode !== "session_count"`, belum ada Payment | 1 baris, `asal: "laporan"`, `keadaan: "siap-ditagih"` |
| T2 | Laporan `draft` | **tidak** muncul sebagai siap-ditagih |
| T3 | Laporan yang sudah punya Payment (`reportId` cocok) | **tidak** dobel baris |
| T4 | Payment `UNPAID` dengan `dueAt` 42 hari lalu | `keadaan: "lewat"`, `umurHari ≈ 42` |
| T5 | Payment `UNPAID` dengan `dueAt` 3 hari lagi | `keadaan: "terkirim"`, `umurHari` negatif |
| T6 | Payment `PAID` | `keadaan: "lunas"` |
| T7 | `SessionCountBillingProgress` dengan `readyBatchCount > 0` | 1 baris `asal: "paket"`, `mode` memuat "Paket" + targetCount |
| T8 | Murid tidak aktif | **tetap** muncul (nama historis harus bertahan — perilaku `Payments.tsx:53-55`) |
| T9 | `sortTagihanRows` | urutan persis sesuai aturan §3 Langkah 1 |

**Jangkar perilaku lama:** `Payments.tsx:85-92` (`invoiceReportIds`, `readyReportInvoiceCount`,
`tagihanBadge`) — tes T1–T3 harus mereproduksi hitungan itu.

**Selesai bila:** 9 tes lulus; **tidak ada** perubahan pada berkas tes lama.

**Verifikasi:** perintah standar §0 + `npm test -- financeRows`.

---

### Langkah 3 — Ringkasan keuangan lokal (fallback tanpa AI)

**Tujuan:** layar tetap lengkap tanpa AI. Inilah yang membuat tombol biaya jadi **opsional**, bukan penghalang.

**Berkas baru:** `src/lib/financeOverview.ts`

**Kontrak:**

```ts
export interface FinanceOverview {
  month: string;                      // "2026-09"
  masuk: number;                       // uang benar-benar masuk (basis kas, paidAt)
  keluar: number;                      // pengeluaran bulan itu
  sisa: number;                        // masuk - keluar
  potensi: number;                     // pendapatan diakui (akrual)
  piutang: number;                     // tagihan belum lunas
  piutangLewat60: number;              // piutang > 60 hari
  jumlahBelumDitagih: number;          // count baris siap-ditagih
  laporanBelumDibagikan: number;       // sudah final, pdfGeneratedAt kosong
  /** Kalimat siap-tampil dari ATURAN — bukan AI. AI hanya boleh memoles. */
  ringkasLokal: string;
  /** Hal-hal yang layak diperhatikan; dipakai blok "diperhatikan" & jadi bahan prompt AI. */
  sorotan: Array<{ kode: string; teks: string; jumlah?: number }>;
}

export function buildFinanceOverview(input: {
  month: string;
  rows: readonly import("./financeRows").BarisTagihan[];
  cash: readonly {
    month: string; sesi: number; jam: number;
    pendapatan: number; realisasi: number; piutang: number;
    pengeluaran: number; laba: number;
  }[];                                  // hasil getCashSummary()
  reports: readonly { id: string; studentId: string; status?: string; pdfGeneratedAt?: string }[];
}): FinanceOverview;
```

**Aturan:**

1. `sisa = masuk - keluar` (basis kas). `potensi` dan `laba` tetap tersedia agar tidak kehilangan kemampuan lama.
2. `ringkasLokal` disusun **tanpa AI**, contoh bentuknya:
   *"Rp 7,2 jt masuk bulan ini. 2 tagihan Rp 1,4 jt lewat 40 hari. Pengeluaran Rp 1,1 jt."*
3. `sorotan` minimal mencakup: piutang lewat 60 hari, tagihan siap ditagih, laporan final belum dibagikan,
   pengeluaran naik >30% dari rata-rata 3 bulan. **Rumusnya eksplisit, bukan tersembunyi.**
4. **Jangan** memakai AI di berkas ini. Berkas ini harus jalan offline dan tanpa API key.

**Selesai bila:** ada tes yang memverifikasi `sisa`, `piutangLewat60`, dan bahwa `sorotan` muncul
untuk keempat kondisi di atas.

**Verifikasi:** perintah standar §0 + `npm test -- financeOverview`.

---

### Langkah 4 — Layar Uang: 1 layar, 3 blok

**Tujuan:** 4 tab hilang, diganti satu layar dengan susunan tetap.

**Berkas:** `src/screens/Payments.tsx` (rombak), **berkas baru** `src/screens/uang/` untuk blok-bloknya.

**Susunan tetap (dari mockup, jangan improvisasi):**

```
Blok 1  ✦ RINGKASAN AI        — tombol biaya "Jalankan · ~Rp60"; tanpa AI → pakai ringkasLokal
Blok 2  PERLU DITAGIH         — maks 3 `BarisTagihan` teratas + 1 baris ringkas sisanya
Blok 3  BULAN INI             — 3 angka (Masuk · Keluar · Sisa) + 3 baris ▸
        ▸ Rincian tagihan · ▸ Pengeluaran · ▸ Rekap tahunan
```

**Aturan:**

1. **Maks 3 baris** di blok 2. Sisanya direngkas jadi satu baris: `N tagihan lain · Rp x,x jt ▸`.
2. Setiap baris menampilkan aksi dari `baris.aksi` — **jangan** menulis logika aksi di komponen.
3. `Rekap tahunan` dan `Pengeluaran` pindah ke sub-layar (Pola C, `TASK-03` §4). `PengeluaranTab.tsx`
   **dipakai ulang apa adanya**, jangan ditulis ulang.
4. Status DB mentah **tidak boleh** tampil; terjemahkan ke bahasa manusia (`keadaan` → label).
5. Semua nominal dibungkus `MaskedMoney` (hasil `TASK-08`).
6. **Papan pipeline hidup di dalam blok 2** ("Perlu ditagih") — lihat Langkah 6. **Jangan** menambah blok
   ke-4, dan **jangan** memindahkan papan ke layar lain. *(Amandemen 2026-10-01, Q3.)*

**Selesai bila:** layar Uang memuat tepat 3 blok + 3 baris `▸`; tidak ada tabel >4 kolom; 3 baris
teratas untuk data contoh sama dengan yang ditampilkan `TagihanTab` sekarang.

**Verifikasi:** perintah standar §0 + bandingkan angka blok 2 & 3 dengan `RingkasanTab` versi lama.

---

### Langkah 5 — `RekapTab` 8 kolom → 3 kolom

**Tujuan:** rekap tahunan terbaca di HP.

**Berkas:** `src/screens/payments/RekapTab.tsx`

**Aturan:**

1. Tampilan utama: **3 kolom** — `Bulan` · `Sisa kas` · `Piutang` (dari `MonthCashSummary`).
2. Tombol `Lihat lengkap ▸` membuka tabel penuh (8 kolom) dalam tampilan yang bisa digeser ke samping.
3. Ekspor CSV **tetap ada** dan **tidak berubah** — kemampuan lama tidak boleh hilang.
4. Baris "Total" tetap di bawah tabel utama.

**Selesai bila:** tidak ada tabel 8 kolom yang tampil langsung di HP; CSV menghasilkan berkas
**byte-identik** dengan sebelumnya untuk data yang sama.

**Verifikasi:** perintah standar §0 + `npm test -- csv` (tes CSV lama harus tetap lulus).

---

### Langkah 6 — Redesign `FinancePipelineBoard` (bukan dibubarkan)

> **Amandemen 2026-10-01 (Q3).** Keputusan pemilik: papan **dipertahankan** dan di-redesign.
> Langkah ini sebelumnya berbunyi *"Bubarkan"*; DoD & perintah verifikasinya **diganti**.
> Papan tetap hidup **di dalam blok 2 "Perlu ditagih"** (tidak menambah blok ke-4).

**Tujuan:** memakai kekuatan papan (melihat "langkah berikutnya per murid" sekaligus) tanpa
kerumitan konsep yang tidak cocok dengan pekerjaan satu tutor.

**Berkas:** `src/screens/payments/FinancePipelineBoard.tsx` (di-redesign) + `RingkasanTab.tsx` (tempat render).

**Yang dilakukan (tap-driven — TIDAK ada pustaka DnD baru, `ATURAN-AI` §3 — dulu §2.2; nomor bagiannya berubah 2026-10-07):**

1. **Bentuk board+list:** rail kartu `snap-x snap-mandatory` (kartu `w-[78%]`) + daftar baris di bawahnya
   untuk tahap yang sedang difokuskan. Ruang efektif 412px ≈ 382px → **jangan** 5 kolom sejajar.
2. **Kartu hidup:** status, nominal (dibungkus `MaskedMoney`), umur piutang (derive `invoiceAgeDays`/
   `ageBucket` dari `lib/finance.ts`), dan **satu aksi `nextAction`** + menu `⋯` berisi aksi lain.
3. **Mode ringkas:** tombol yang meringkas papan jadi 3 baris prioritas (dipakai saat tidak sedang menagih).
4. **Filter cerdas:** chip tahap (pola `TagihanTab.tsx:270`) + tombol "Tampilkan yang perlu tindakan".
5. **Warna konsisten:** pakai token hasil Langkah 1–3 (TASK-04), bukan kelas warna langsung.
6. **Aksesibilitas:** perbaiki tooltip/ukuran teks grafik bila grafik dipakai di kartu
   (`docs/06-AUDIT-UIUX-2026-10-01.md` K-09) — tooltip harus bisa difokus keyboard.

**Pemetaan kemampuan lama → tempat baru (jangan kehilangan satu pun):**

| Langkah pipeline sekarang | Menjadi |
|---|---|
| `create-report` — "Buat laporan" | aksi `rincian` → tautan ke laporan murid |
| `confirm-report` — "Periksa & finalkan laporan" | aksi `terbitkan` di baris `asal: "laporan"` |
| `create-invoice` — "Terbitkan invoice" | aksi `terbitkan` |
| `send-wa` — "Kirim pengingat WA" | aksi `kirim-wa` |
| `mark-paid` — "Tandai lunas" | aksi `tandai-lunas` |
| `share-report` — "Bagikan laporan" | aksi `rincian` → laporan |

**Selesai bila:** papan tetap ada **dan tetap diimpor**; keempat aturan Langkah 4 tetap dipatuhi
(1 layar, 3 blok tetap); keenam kemampuan di atas tercapai (buktikan dengan daftar centang di §9).

**Verifikasi:** perintah standar §0 + `(Get-ChildItem -Recurse src -Include *.tsx -File | Select-String -Pattern "FinancePipelineBoard").Count`
→ **harus TIDAK kosong** (kebalikan dari perintah lama).

---

### Langkah 7 — Navigasi: 5 pintu + FAB → 3 pintu + 1 aksi di nav

**Tujuan:** memenuhi kontrak `K1.1` dan menghapus FAB yang menutupi konten.

**Berkas:** `src/components/BottomNav.tsx`, `src/App.tsx` (rute), `src/screens/home/Home.tsx`

**Yang dilakukan:**

1. `NAV_ITEMS` (jangkar: `BottomNav.tsx:11`) → **3 pintu**: `Hari Ini` (`/`), `Murid` (`/students`),
   `Uang` (`/payments` atau rute baru `/uang`).
2. **Satu aksi di dalam nav**: tombol `+ Catat sesi` yang lebarnya melebar. Label & tujuannya
   **kontekstual** (mis. `Tutup bulan September` saat akhir bulan) — kontrak `K1.3`.
3. **Hapus FAB mengambang** dan `fab-label` dari Home. Alasan tertulis: menutupi konten pada layar padat
   (bukti: mockup Home frame ②).
4. Rute `/capture` dan `/report` **tetap ada** (deep link & E2E memakainya) walau tidak lagi jadi pintu nav.
   Tambahkan **redirect** dari rute lama bila nama berubah, supaya bookmark tidak mati.
5. **Perbarui selector E2E** di `e2e/` yang menyebut label nav lama. Lakukan di langkah yang sama,
   jangan tunda.

**Selesai bila:** nav memuat tepat 3 `NavLink` + 1 tombol aksi; tidak ada elemen `fixed` yang menutupi
konten (periksa di 390px pada Home, Uang, Murid); `npm run e2e` lulus.

**Verifikasi:** perintah standar §0 + `npm run e2e`.

---

### Langkah 8 — Tombol biaya AI di Ringkasan Uang (integrasi `TASK-07`)

**Tujuan:** AI masuk ke keuangan dengan gerbang biaya, tanpa menggantikan aturan.

**Prasyarat:** [`TASK-07`](TASK-07-kontrak-ai-berbiaya.md) selesai (satu jalur `useAiAction`).

**Berkas:** blok 1 layar Uang + `src/lib/aiClient.ts` (fungsi `generateFinancialInsights` yang sudah ada)

**Aturan:**

1. Tombol berbunyi `Jalankan · ~Rp60`; memakai estimasi `estimateFinancialInsightsCost()` yang **sudah ada**
   (`aiClient.ts:576`) — jangan buat estimator baru.
2. **Yang dikirim:** hanya angka + kode sorotan dari `FinanceOverview` (`sorotan[].teks`, agregat).
   **Tidak** nama murid, **tidak** catatan bebas. Cantumkan ini di modal sebagai chip daftar data.
3. Bila AI gagal / kuota habis / belum ada API key → tampilkan `ringkasLokal` dan **jangan** tampilkan galat
   yang menakutkan; cukup satu baris tenang: *"Ringkasan lokal dipakai — AI tidak dijalankan."*
4. Hasil AI **wajib** divalidasi seperti pola `src/lib/aiValidation.ts` yang sudah ada.

**Selesai bila:** menekan tombol membuka modal biaya lebih dulu; membatalkan modal **tidak** memanggil API;
tanpa API key layar tetap berisi `ringkasLokal`.

**Verifikasi:** perintah standar §0 + uji dengan API key dikosongkan dan dengan modal dibatalkan.

## 4. Pola umum

- **Pola uang tertutup:** semua nominal lewat `MaskedMoney` (`TASK-08`). Tidak ada `formatRupiah` di layar.
- **Pola baris:** satu baris = satu keputusan; aksi di dalam baris.
- **Pola label mekanisme:** `mode` + `cakupan` sebagai teks kecil di bawah nama murid. Inilah pengganti
  5 UI mekanisme tagih — **jangan** membuat cabang UI per mekanisme.
- **Pola fallback:** setiap blok AI punya padanan lokal. Kalau tidak punya, blok itu belum boleh ditambah AI.

## 5. Jebakan yang sudah pernah terjadi

| Jebakan | Gejala | Cara menghindar |
|---|---|---|
| Menambah query baru padahal repo sudah punya | data dobel, angka beda antar blok | Periksa daftar §2 sebelum menulis query |
| Laporan final dihitung dobel | "siap ditagih" muncul padahal invoice sudah ada | Saring dengan `invoiceReportIds` seperti `Payments.tsx:85` |
| Murid nonaktif hilang dari tagihan | nama historis jadi "—" | Muat `listStudents()` **tanpa** filter aktif (perilaku `Payments.tsx:53-55`) |
| `useLiveQuery` dihapus bersama tab lama | layar kosong / data tidak segar | Pindahkan query ke blok baru, jangan hapus |
| CSV berubah tanpa sengaja | tutor kehilangan format laporan lamanya | Jalankan tes `csv` setelah Langkah 5 |
| AI jadi satu-satunya sumber angka | angka tidak bisa dipertanggungjawabkan ke orang tua | Angka **selalu** dari `financeRows`/`financeOverview` |
| Mengubah label nav tanpa memperbarui E2E | `npm run e2e` patah di banyak tes | Perbarui selector pada langkah yang sama |

## 6. Kalau macet

| Gejala | Sebab | Tindakan |
|---|---|---|
| Jumlah "siap ditagih" beda dengan versi lama | aturan T1–T3 belum persis | Bandingkan dengan `Payments.tsx:85-92`, perbaiki tesnya dulu |
| Baris paket muncul ganda | Payment paket juga terhitung sebagai `terbit` | Satu baris per `studentId` + siklus; gabungkan di `buildTagihanRows` |
| `umurHari` negatif padahal lewat | zona waktu (WIB vs UTC) | Pakai `todayWIB()` dari `src/lib/format.ts`, bukan `new Date()` |
| E2E gagal setelah nav dirombak | label/urutan berubah | Perbarui selector; jangan mengembalikan 5 tab |
| Layar Uang kosong saat PIN belum dibuat | `needsSetup` tidak ditangani | Tampilkan ajakan buat PIN seperti `Payments.tsx:107-121` |

> Jangan menutupi macet dengan menambah tab lagi. Kalau sebuah isi tidak muat di 3 blok,
> tempatnya di sub-layar `▸` — bukan tab baru.

## 7. Larangan konkret

| ❌ JANGAN sentuh | Alasan |
|---|---|
| `src/lib/finance.ts`, `financePipeline.ts` (rumus) | mengubahnya mengubah angka yang sudah benar |
| `src/db/repos/paymentRepo.ts` (logika) | tugas ini pemakai, bukan pengubah repo |
| `src/db/db.ts` (versi schema) | tidak perlu data baru |
| `src/lib/csv.ts` (format ekspor) | kemampuan lama harus identik |
| `src/lib/crypto.ts`, alur PIN di `Settings.tsx` | di luar lingkup (ada di `TASK-08`) |
| `CaptureSession.tsx`, `MonthlyReport.tsx` (logika) | tugas lain; risiko tabrakan besar |

## 8. Catatan penyimpangan

| Tanggal | Langkah | Yang terjadi | Keputusan |
|---|---|---|---|
| | | | |

## 9. Progres

- [ ] **L1 — `financeRows.ts`.** Fungsi + tipe ada, tanpa Dexie
- [ ] **L2 — 9 tes pembangun.** `npm test -- financeRows`: ___
- [ ] **L3 — `financeOverview.ts`.** `npm test -- financeOverview`: ___
- [ ] **L4 — Layar Uang (3 blok).** Angka blok 2 & 3 sama dengan versi lama: ya/tidak
- [ ] **L5 — Rekap 3 kolom.** CSV identik: ya/tidak
- [ ] **L6 — Pipeline di-redesign.** Papan tetap ada & tetap diimpor: ya/tidak · berada di dalam blok "Perlu ditagih": ya/tidak · keenam kemampuan tercapai: ___ dari 6
- [ ] **L7 — Nav 3 pintu + aksi.** E2E lulus: ya/tidak
- [ ] **L8 — Tombol biaya AI.** Batal = tidak memanggil API: ya/tidak

**Progres G3-02 (sejak 2026-10-05; ini bukan langkah L1–L8 di atas).** `TagihanTab.tsx`: 1036 → **845** (bagian 0) → **915** (K-05/K-03/K-07) → **961** (K-06).

- [x] **Bagian 0 — refactor terbatas.** 1036 → 845; target **≤800 belum** tercapai. Tiga ekstraksi: `RecoveryPointPickerModal` · `BillingHelpModal` · `CancelledInvoicesSection`. Gate: `tsc` ✓ · `eslint` ✓ · suite ✓ · `build` ✓
- [x] **K-05 — pencarian murid.** Kotak `Cari murid` selalu tampil; menyaring daftar tagihan + antrean "Laporan final siap ditagih" + antrean "Tagihan per Pertemuan" + tile "01 · Siap ditagih"; ekspor CSV/PDF ikut tersaring. Bukti: `invoiceListFilters.test.ts` (21 tes) · suite 803/66. ⏳ **belum** diuji klik di perangkat
- [x] **K-03 — badge "Terlambat N hari" + jatuh tempo `dayLabel`.** Bukti: `invoiceDueLabel.test.ts` (11 tes). ⏳ **belum** dilihat mata di perangkat
- [x] **K-07 — daftar selalu dirender + pesan kosong per keadaan.** `showIssuedList` dihapus sebagai pengontrol tampil. Bukti: 6 tes `emptyIssuedMessage`. ✅ **Residunya sudah dibersihkan 2026-10-05:** `showIssuedList` (`useInvoiceFilters.ts:148,209`) dan `agingBuckets` (`:80–87` dihitung, `:202` dikembalikan — `TagihanTab` menghitung `agingRows` sendiri dari `billRows`) tidak punya konsumen sama sekali, jadi keduanya dibuang bersama impor `ageBucket`/`invoiceAgeDays`/`AgeBucket` yang menjadi mati. Diff 3 tambah / 14 hapus; nol perubahan perilaku. Bukti: `Select-String "showIssuedList|agingBuckets"` di `src` → tinggal satu komentar riwayat di `TagihanTab.tsx`
- [x] **#6 K-06 — filter lanjutan.** Di depan tinggal **tiga kontrol**: kotak `Cari murid` · pemilih tahap (4 kartu + jumlah + "Tampilkan semua langkah") · tombol `Filter lanjutan` + chip `N filter aktif · Hapus`. Panelnya = **pemindahan byte-identik** kartu "Umur piutang" + blok "Asal invoice" + baris ekspor (tidak ada kemampuan yang dihapus). Aturan baru di modul murni yang sudah ada, `invoiceListFilters.ts`: `ORIGIN_FILTERS` (label asal jadi satu sumber) · `activeInvoiceFilters` · `activeFilterChipLabel` · `activeFilterChipAriaLabel`. Chip menghitung & melepas **pencarian + umur piutang + asal** saja (pemilih tahap tidak ikut — kartunya selalu terlihat). Bukti: `invoiceListFilters.test.ts` **21 → 38 tes** · suite 820/66 · area keuangan 107. ⏳ **belum** diuji klik di perangkat; `e2e`/`e2e:uiux` menyusul (f1)
- [ ] **#8 K-01 — peringatan saat mengubah nominal tagihan** (asal tagihan + konsekuensi + tombol eksplisit "Ya, ubah asal tagihan"); UI saja, `paymentRepo.ts` tidak diubah; butuh tes baru (`paymentRepo` belum punya berkas tes)
- [ ] **#9 K-12 — input nominal:** pemisah ribuan saat mengetik + centang "Tersimpan ✓" + pesan inline saat tidak valid
- [ ] **#10 K-13 — gerbang PIN jadi `<form>`** (Enter mengirim) + hitung mundur lockout "Coba lagi dalam N detik"
- [ ] **#11 — nav 5 → 3 pintu + 1 aksi.** **Paling akhir**, sekali saja (selector E2E patah di situ)
- [x] **`npm run e2e` + `e2e:uiux` sesudah K-06** (perjanjian f1) — **sudah dijalankan dua kali**: run A sesudah K-06 **78 lulus / 6 skip / 0 gagal** · run B atas revisi final **77 lulus / 6 skip / 1 flake** (`capture-closeout-failure.spec.ts`, lulus sendirian & 4/4 saat diulang — lihat `SERAH-TERIMA` §4.5 butir 3) · `e2e:uiux` **56 lulus / 0 gagal** di kedua run. Catatan cakupan: `e2e:uiux` mengukur `?tab=ringkasan`, jadi panel K-06 di `?tab=tagihan` **belum** dijaga guard UI

**Progres G3-02 butir 1–3 (2026-10-07; tiga butir yang dipulihkan lewat keputusan D1).** Ini langkah L1–L5 di
atas, dikerjakan langsung sebagai satu tugas.

- [x] **#1 L1–L3 — pembangun murni.** `src/lib/financeRows.ts` (tipe `BarisTagihan` + `buildTagihanRows` +
  `sortTagihanRows` + `barisBelumLunas` + `hitungBarisButuhAksi`) dan `src/lib/financeOverview.ts`
  (`buildFinanceOverview` + `rupiahRingkas`). Keduanya tanpa impor Dexie. Tes: `financeRows.test.ts` **19 tes** ·
  `financeOverview.test.ts` **18 tes**. Sepuluh kasus wajib T1–T9 di §Langkah 2 semuanya ada, termasuk murid
  nonaktif tetap tampil dan urutan `lewat → siap-ditagih → terkirim → lunas`. Temuan yang mengubah rencana:
  urutan `siap-ditagih` di §Langkah 1 tidak menyebut tie-breaker, jadi dipakai nominal terbesar lebih dulu
  (yang paling menahan kas) — aturan itu sekarang eksplisit di kode dan di tes.
- [x] **#3 L5 — Rekap tiga kolom.** `RekapTab.tsx`: tampilan utama `Bulan · Sisa kas · Piutang` untuk semua
  lebar layar, plus tombol `Lihat lengkap ▸` (`aria-expanded` + `aria-controls`) yang membuka tabel 8 kolom
  yang bisa digeser ke samping. Dua tabel lama (kartu dua baris `lg:hidden` + tabel 8 kolom `hidden lg:block`)
  digantikan; tabel penuh kini satu tempat, bukan dua tampilan yang berbeda per lebar layar. `exportAuditCsv`
  dan `exportMonthlyCsv` **tidak tersentuh satu karakter pun** — diperiksa dengan `git diff` pada blok itu.
- [x] **#2 L4 — layar Uang satu layar tiga blok.** Berkas baru `src/screens/uang/UangBeranda.tsx`; `Payments.tsx`
  direstrukturisasi. Tampilan utama `/payments` (tanpa `?tab=`) = blok 1 ✦ Ringkasan AI (memakai `ringkasLokal`
  + `sorotan`, selalu tersedia tanpa API key), blok 2 Perlu ditagih (maks 3 baris teratas dari `buildTagihanRows`
  + satu baris "N tagihan lain · Rp x ▸"), blok 3 Bulan ini (Masuk · Keluar · Sisa + tiga pintasan Rincian
  tagihan / Pengeluaran / Rekap tahunan). **Empat tab lama tidak dihapus, tetapi dipindahkan menjadi sub-layar**:
  keempat komponen tab tetap dirender apa adanya di `?tab=ringkasan|tagihan|pengeluaran|rekap`, jadi tautan lama,
  bookmark, `e2e` (`?tab=tagihan`), dan penjaga `e2e:uiux` (`?tab=ringkasan`) tetap bekerja. Bilah tab kini hanya
  muncul saat sebuah sub-layar terbuka, ditambah tombol "← Kembali ke Uang".
  **Risiko yang sengaja diterima:** pemilih sub-layar jadi kurang terlihat. Dicatat sebagai pekerjaan tersendiri
  di `PEKERJAAN.md` bagian 4, bukan diperbaiki di sini — mengubah navigasi sekarang akan mematahkan pemilih pada
  test tampilan yang justru sedang dijaga butir 11.
  **Angka tidak berubah:** badge tagihan memakai `hitungBarisButuhAksi` yang menghitung baris `siap-ditagih`
  saja, yaitu hitungan yang sama dengan `readyReportInvoiceCount + packageActionCount` versi lama.
  **Belum:** layar tiga blok ini **belum pernah dilihat mata di perangkat**, dan AI pada blok 1 masih memakai
  padanan lokal (`ringkasLokal`); jalur `AiCostModal` tetap hidup di sub-layar analitik, dan pindahnya ke dalam
  blok 1 menunggu G3-04 (satu jalur `useAiAction`).

## 10. Riwayat tugas

| Tanggal | Perubahan | Versi | Hasil |
|---|---|---|---|
| 2026-09-25 | Dibuat dari keputusan pemilik: keuangan prioritas rombak | v1.75.1 | `todo` |
| 2026-10-01 | Amandemen **Q3**: Langkah 6 berubah dari *Bubarkan `FinancePipelineBoard`* → **Redesign** (board+list tap-driven, hidup di dalam blok "Perlu ditagih"); DoD & perintah verifikasi diganti (impor harus **tetap ada**) | v1.79.3 | `todo` |
| 2026-10-05 | **G3-02 bagian 0 (refactor terbatas, Q9/A13) — langkah 1.** Berkas baru: `src/screens/payments/RecoveryPointPickerModal.tsx` (ekstraksi panel "pemilih titik pemulihan" R1 dari `TagihanTab.tsx`). `TagihanTab.tsx` **1036 → 948 baris**. Murni pemindahan: prop 1:1 (`points` · `busyKeys` · `studentName` · `onClose` · `onPick`), teks dan kelas identik; import `snapshotMomentLabel` yang menjadi mati dibersihkan. **Catatan angka:** §2 baris `TagihanTab.tsx` menulis **794** (potret 2026-09-25); terukur 2026-10-05 = **1036** sebelum refactor — ukur sendiri dengan `npm run measure loc`, jangan percaya angka dokumen. Gate: `tsc -b` ✓ · `eslint src --max-warnings 0` ✓ · suite penuh **771 lulus / 64 berkas** ✓ · `build` ✓ · `e2e` `finance.spec.ts` + `billing-session-count.runtime.spec.ts` **4 lulus / 0 gagal** (chromium + mobile) ✓ · tes area keuangan **54 lulus** ✓ | — | `belum` |
| 2026-10-05 | **G3-02 bagian 0 — langkah 2: panel bantuan tagihan diekstrak.** Berkas baru: `src/screens/payments/BillingHelpModal.tsx` (panel "Cara Kerja Tagihan" — **seluruhnya statis**, satu-satunya prop `onClose`). `TagihanTab.tsx` **948 → 895 baris** (sisa **95** dari target ≤800). Import `Modal` di `TagihanTab` menjadi mati dan dibersihkan. Cara potong: skrip `.design-audit/cut-jsx-block.mjs` (memverifikasi penanda + penutup + baris sesudahnya sebelum memotong; berhenti tanpa menulis bila bentuknya tidak cocok) — bukan anchor `edit` 55 baris. **Jebakan yang muncul dua kali:** blok JSX kondisional ditutup `)}` pada baris **terpisah**, sehingga pengganti yang juga berakhir `)}` menghasilkan `)}` ganda; `tsc` menangkapnya segera dan skripnya kini memotong **termasuk** baris lanjutan itu. Gate: `tsc -b` ✓ · `eslint src --max-warnings 0` ✓ · suite penuh **771 lulus / 64 berkas** ✓ · `build` ✓ · `e2e` `finance.spec.ts` + `billing-session-count.runtime.spec.ts` **4 lulus / 0 gagal** ✓ | — | `belum` |
| 2026-10-05 | **G3-02 bagian 0 — langkah 3: blok "Tagihan dibatalkan" diekstrak.** Berkas baru: `src/screens/payments/CancelledInvoicesSection.tsx` (tampilan + tiga callback; seluruh keadaan tetap di `TagihanTab`, logika tetap di `useInvoiceRecovery`). `TagihanTab.tsx` **895 → 845 baris**. Dua import menjadi mati dan dibersihkan (`invoiceKindLabel`, `RECOVERY_LIMITS_HINT`) plus `monthLabel` dari `lib/format`. **Koreksi tipe yang saya temukan:** prop `studentMap` semula saya tulis `StudentMap` (peta berwarna dari `lib/studentColor`), padahal `TagihanTab` meneruskan `Map<string, Student>` dari `useInvoiceFilters`; karena blok ini hanya membaca `.name`, propnya dilonggarkan menjadi `ReadonlyMap<string, { name: string }>` — tipe yang lebih sempit menuntut medan yang tidak pernah dibaca di sini. Gate: `tsc -b` ✓ · `eslint src --max-warnings 0` ✓ · suite penuh **771 lulus / 64 berkas** ✓ · `build` ✓ · `e2e` `finance.spec.ts` + `billing-session-count.runtime.spec.ts` **4 lulus / 0 gagal** ✓ | — | `belum` |
| 2026-10-05 | **G3-02 kluster daftar tagihan — fitur #4 K-05 (sisa, keputusan pemilik e2), #5 K-03 (opsi b1), #7 K-07.** Dua berkas baru **atas izin pemilik (opsi c2)**: `src/lib/invoiceDueLabel.ts` (fungsi murni label jatuh tempo; memakai ulang `dayLabel()` dari `lib/format.ts` — **tidak** menyentuh `lib/finance.ts` yang terlarang) + `src/screens/payments/invoiceListFilters.ts` (pencocokan nama & pesan kosong per keadaan filter), masing-masing dengan tes (11 + 21 tes). `TagihanTab.tsx` **845 → 915**: kotak `Cari murid` kini **selalu tampil** (🔍 + tombol `Hapus pencarian`, pola `Students.tsx`, ≥36 px) dan menyaring **seluruh** daftar di layar itu — daftar tagihan, antrean "Laporan final siap ditagih", dan antrean "Tagihan per Pertemuan" — plus tile "01 · Siap ditagih" ikut tersaring; chip umur piutang dilepas saat kata kunci berubah (kalau tidak, "cari Budi" di bucket 31–60 hari tampak seperti Budi tidak ada). `InvoiceRow.tsx` **+25**: badge **"Terlambat N hari"** hanya untuk yang sudah lewat (yang belum lewat tetap memakai bucket umur piutang — penanda umur ≠ penanda keterlambatan), tepat hari-H tidak menampilkan umur, dan "Jatuh tempo" memakai `dayLabel` (bukan ISO) di ringkasan **dan** rincian. **Dua perubahan perilaku yang disetujui sadar:** (a) daftar tagihan memakai `visibleBillRows` sehingga chip umur piutang akhirnya juga berlaku pada rekap PDF (sebelumnya hanya CSV yang menyaring) — CSV sendiri tidak disentuh (`csv.ts` terlarang); (b) pindah ke tahap "Siap ditagih" **tidak lagi menyembunyikan** kartu daftar (`showIssuedList` dihapus sebagai pengontrol tampil) — yang berubah hanya isinya menjadi pesan kosong per keadaan. **Temuan:** `showIssuedList` kini **kode mati** di `useInvoiceFilters.ts:148,209` — belum dihapus (satu langkah = satu perubahan). Gate: `tsc -b` ✓ · `eslint src --max-warnings 0` ✓ · suite penuh **803 lulus / 66 berkas** ✓ · smoke **183** ✓ · area keuangan **54** ✓ · `csv` **4** ✓ · `build` ✓ · `check:docs` ✓ · LF 6/6 berkas ✓ · `e2e`/`e2e:uiux` **⏸ belum** (perjanjian f1: dijalankan sekali setelah K-06) | — | `belum` |
| 2026-10-05 | **G3-02 fitur #6 K-06 — "Filter lanjutan".** Di depan tinggal **tiga kontrol**: kotak `Cari murid`, pemilih tahap (4 kartu + jumlah + "Tampilkan semua langkah"), dan tombol `Filter lanjutan` + chip `N filter aktif · Hapus`. Isi panel = **murni pemindahan byte-identik** tiga blok lama: kartu "Umur piutang" (494–533), baris ekspor (747–759), blok "Asal invoice" (760–780) — jadi 12 dari 13 kontrol yang dulu tampil sekaligus kini di balik satu tombol. Aturan barunya di modul murni yang **sudah ada**, `src/screens/payments/invoiceListFilters.ts`: `ORIGIN_FILTERS` (label asal jadi satu sumber; `TagihanTab` tidak lagi menyalin 5 pasang label inline), `activeInvoiceFilters()`, `activeFilterChipLabel()`, `activeFilterChipAriaLabel()`. **Semantik chip (keputusan pemilik putaran ini):** yang dihitung dan dilepas hanya **pencarian + umur piutang + asal** — pemilih tahap tidak ikut karena kartunya selalu terlihat; teks terlihat tetap pendek ("N filter aktif · Hapus"), nama tiap filter hidup di `aria-label`. Pindah blok dikerjakan `.design-audit/pindah-filter-lanjutan.cjs` yang menyeimbangkan `<div>` dan memverifikasi baris **sesudah** blok sebelum menulis (dry-run dulu; menolak menulis bila bentuknya tidak cocok). Gate: `tsc -b` ✓ · `eslint src --max-warnings 0` ✓ · suite penuh **820 lulus / 66 berkas** ✓ · area keuangan **107** ✓ · smoke **183** ✓ · `build` (dist/sw.js) ✓ · `invoiceListFilters.test.ts` **21 → 38** tes (+17) · LF 3/3 berkas ✓ · `TagihanTab.tsx` **915 → 961** baris. **Belum:** `e2e`/`e2e:uiux` (perjanjian f1 — jadi langkah berikutnya) dan klik mata di perangkat. | — | `belum` |
| 2026-10-05 | **Pembersihan kode mati `useInvoiceFilters.ts` (residu K-07/K-06).** `showIssuedList` (dihitung & dikembalikan, nol konsumen sejak K-07) dan `agingBuckets` (dihitung & dikembalikan, nol konsumen — `TagihanTab` menghitung `agingRows` sendiri dari `billRows`) dibuang bersama impor `ageBucket`/`invoiceAgeDays`/`AgeBucket` yang menjadi mati. **Nol perubahan perilaku** (diff 3 tambah / 14 hapus; `tsc` + `eslint` + suite penuh memastikan). Sekaligus: berkas itu utuh CRLF di working tree (index `i/lf`) dan dinetralkan ke LF karena disentuh tugas ini. Bukti akhir: pencarian `showIssuedList` dan `agingBuckets` di `src` → tinggal 1 komentar riwayat · suite **837 lulus / 66 berkas** · gate `e2e`/`e2e:uiux` diulang (satu flake, lulus sendirian). | — | `selesai` |
| 2026-10-07 | **G3-02 butir 1, 2, 3 (langkah L1–L5) — tiga butir yang dipulihkan lewat keputusan D1.** Butir 1: `src/lib/financeRows.ts` (tipe `BarisTagihan` · `buildTagihanRows` · `sortTagihanRows` · `barisBelumLunas` · `hitungBarisButuhAksi`) + `src/lib/financeOverview.ts` (`buildFinanceOverview` · `rupiahRingkas`), keduanya bebas Dexie, dengan `financeRows.test.ts` (**19 tes**) dan `financeOverview.test.ts` (**18 tes**) — seluruh kasus wajib T1–T9 di §Langkah 2 tercakup. Butir 3: `RekapTab.tsx` tampilan utama 3 kolom (`Bulan · Sisa kas · Piutang`) untuk semua lebar layar + tombol `Lihat lengkap ▸` (`aria-expanded`/`aria-controls`) yang membuka tabel 8 kolom yang bisa digeser; dua tabel lama (kartu `lg:hidden` + tabel `hidden lg:block`) digantikan satu tabel utama, dan blok CSV **tidak tersentuh** (diverifikasi dengan `git diff` pada baris `exportAuditCsv`/`exportMonthlyCsv`). Butir 2: berkas baru `src/screens/uang/UangBeranda.tsx`, `Payments.tsx` menjadi satu layar tiga blok tetap (Ringkasan AI · Perlu ditagih maks 3 baris + baris "N tagihan lain · Rp x ▸" · Bulan ini Masuk/Keluar/Sisa + tiga pintasan); **empat tab lama tidak dihapus tetapi dipindahkan menjadi sub-layar `?tab=`**, jadi tautan lama, bookmark, `e2e` (`?tab=tagihan`), dan penjaga `e2e:uiux` (`?tab=ringkasan`) tetap bekerja; bilah tab kini hanya muncul saat sebuah sub-layar terbuka, ditambah tombol "← Kembali ke Uang". Badge tagihan memakai `hitungBarisButuhAksi` (baris `siap-ditagih` saja) agar angkanya sama dengan `readyReportInvoiceCount + packageActionCount` versi lama. Gate: `tsc -b` ✓ · suite **886 lulus / 68 berkas** ✓ · `build` (dist/sw.js) ✓ · `eslint src` 0 ✓. **Belum:** klik mata di perangkat, `e2e`/`e2e:uiux` untuk layar tiga blok ini, pemilih sub-layar yang kini kurang terlihat (dicatat di `PEKERJAAN.md` bagian 4), dan AI pada blok 1 (padanan lokal dipakai sampai G3-04). | v1.93.0 | tiga butir `selesai` |
| 2026-10-07 | **Penjaga tampilan dijalankan — dan menemukan tiga hal.** Keputusan pemilik putaran ini: **perluas cakupan sekarang**, bukan menunggu butir 11. `e2e-uiux/uiux-metrics.spec.ts`: entri `keuangan` dipindah dari `?tab=ringkasan` ke `/payments` polos, ditambah entri baru `keuangan-tagihan` (`?tab=tagihan`) yang memenuhi keputusan D4. **Run pertama: 58 lulus / 6 gagal — keenamnya temuan nyata.** Tiga pra-eksisting yang tadinya tidak pernah terukur: kontras `Hal 1/1` (#9ca3af, **2,54:1**) dan badge "Belum dibayar" (#d97706, **2,86:1**) di `InvoicePdfPages.tsx` → diganti `#4b5563` (**7,56:1**) dan `#78350f` (**8,15:1**); tombol "+ Tagihan Manual" terukur 348×20 px di `ManualInvoiceForm.tsx` → `min-h-11`. Satu milik pekerjaan ini: tautan "Rekap tahunan" sebaris terukur 84×16 px di blok 3 → tautannya dihapus karena blok itu sudah punya baris pintasan sendiri. **Satu regresi yang saya buat lalu saya tutup:** `e2e/finance.spec.ts` membuka `/payments` polos lalu memeriksa kartu `Uang masuk · …` dan "Analitik lanjutan" yang kini hidup di sub-layar — assertion tidak dihapus, alurnya disesuaikan, dan ditambah pemeriksaan tabel 3 kolom + tombol "Lihat lengkap". Dua jebakan Playwright yang muncul: `getByRole` mencocokkan nama yang bisa diakses **seluruhnya** (tombol pintasan bernama "Pengeluaran Rp 640.000 ▸" tidak cocok dengan pola berawalan), dan `compactLabel` menyembunyikan teks "Pengeluaran" di layar sempit — peran tab menyelesaikan keduanya. **Bukti akhir:** `e2e:uiux` **64 lulus / 0 gagal** · `e2e` **75 lulus / 6 skip** · suite unit **886/68** · `tsc -b` ✓ · `build` ✓ · `eslint src e2e e2e-uiux` 0 ✓. Dua kegagalan sisa (`report-export.spec.ts:85`, `screenshot-katalog.spec.ts:139`) adalah flake beban-tinggi: **dibuktikan lulus di HEAD tanpa perubahan apa pun** lewat `git stash`, dan lulus saat dijalankan sendirian — bukan regresi. **Belum:** mata pemilik di perangkat, dan AI di blok 1 (menunggu G3-04). | v1.93.0 | tiga butir `selesai` |
