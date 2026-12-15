> **Diarsipkan 2026-12-15.** Dokumen ini bersifat historis dan tidak lagi menjadi acuan aktif; isi dibekukan. Pengganti: [PEKERJAAN.md](../kerja/PEKERJAAN.md) dan [ATURAN-AI.md](../kerja/ATURAN-AI.md).

# AUDIT 2026-12-13 — ALUR LAPORAN BULANAN → TAGIHAN → PEMBAYARAN → REKAP

> **Status: selesai untuk lingkup yang dijalankan.** Setiap baris R1–R19 berisi lulus, gagal,
> atau belum terbukti. Data asli **tidak** diperiksa karena kata sandi arsip tidak tersedia;
> itu ditulis di §5, bukan diklaim.
> Pengawas: sesi audit. Versi awal `1.125.0` (commit `0db72f2`). Bukti mentah:
> `.design-audit/audit/2026-12-13/`.

## 1. Lingkup dan batas

Diperiksa: sesi → laporan draft → final → dibagikan → tagihan → dikirim → lunas → rekap; plus
penulis data yang bisa mengubah angka, jalan koreksi, no-show, rollback, kunci uang, dan hapus murid.

Sengaja **tidak** diperiksa: reset total (D14), dua build PWA lewat Vercel (tugas pemilik), dan
perubahan pada berkas terlarang §3 di luar yang dibuka keputusan pemilik 2026-12-13.

**Batas data:** rekonsiliasi data asli **tidak dijalankan**. Kata sandi
`leskolui-backup-2026-12-10.jles` tidak tersedia; menebak atau menulisnya ke dokumen dilarang.
Seluruh temuan di bawah berasal dari salinan/fixture, bukan dari data pemilik.

## 2. Baseline

| Hal | Nilai | Bukti |
|---|---|---|
| Commit | `0db72f2` | `.design-audit/audit/2026-12-13/baseline-git-log.txt` |
| Versi | `1.125.0` | `baseline-version.txt` |
| `npx tsc -b` | exit 0 | `baseline-tsc-exit.txt` |
| Suite | **1.690 tes / 123 berkas** | `baseline-suite.txt` |
| `.design-audit` | diabaikan git | `baseline-check-ignore.txt` |
| Penulis tabel uang | 40 jalur, 35 transaksi `rw` | `inventory-writers.md` |

Catatan: folder bukti sudah berisi berkas dari pukul 05.07–05.28 (bukan sesi ini); tidak ditimpa.

## 3. Tabel temuan

Tingkat akhir memperhitungkan keputusan pemilik 2026-12-13 dan perbaikan yang sudah dikerjakan.

| ID | Tingkat | Bukti | Keadaan |
|---|---|---|---|
| F-A | S1/S0 | P1: `deleteSession` pada laporan final berhasil; total **342.500 → 137.000**; invoice PAID tetap 342.500 | **ditutup 2026-12-13 (1A)** — sesi di laporan final ditolak untuk diubah/dihapus |
| F-O | S1 | P1: `updateSession` pada sesi terklaim berhasil; durasi 1→2, biaya 274.000, narasi berubah | **ditutup (2A)** — semua perubahan sesi final ditolak |
| F-B | S1 | P1: `applyAiNarrativeBatch` pada laporan final berhasil; ringkasan/narasi berubah | **ditutup (3B)** — AI/teks boleh sebelum “dibagikan”, ditolak sesudahnya |
| P2-kontrak | S1/S2 | P2: laporan confirmed + invoice UNPAID auto memakai sesi live; PAID/manual memakai snapshot | **ditutup (4A)** — laporan confirmed selalu memakai snapshot; sesi susulan tidak otomatis masuk |
| F-C | S2 | P4: edit nominal paket lalu batal → “lunas atau diedit manual”; sesi terjebak | **ditutup (5B)** — tombol “Kembalikan ke hitungan otomatis” mengembalikan nominal ke total laporan dan membuka pembatalan |
| F-N | S2 | P4: batal paket yang `sharedAt` terisi berhasil tanpa peringatan | **ditutup (6)** — konfirmasi menyebut laporan sudah dibagikan |
| F-P | S1/S2 | P5: no-show billable bulanan tidak masuk laporan/paket/baris tagih | **ditutup sebagai keputusan (7)** — tidak ada otomatisasi no-show; tutor mencatat sesi 1 jam + keterangan/manual |
| F-F | S2/S3 | Rekap: “Sisa kas” memakai laba akrual; label “uang masuk − pengeluaran” menyesatkan | **ditutup (8B)** — kartu menjadi **Kas bersih** (realisasi − pengeluaran); laba akrual ditampilkan terpisah sebagai penjelas |
| F-K | S1 | P1: `updatePaymentAmountById` pada PAID berhasil | **ditutup (A)** — repo menolak PAID |
| F-Q | S2 | P1: klik lunas kedua memindahkan `paidAt` 10 Jan → 10 Feb | **ditutup (A)** — sudah PAID = no-op |
| F-L | S2 | P1: `discardReport` confirmed berhasil | **ditutup (A)** — hanya draft |
| F-A2 | S1 | P1: `upsertReport` mengubah `sessionIds`/total confirmed | **ditutup (A)** — field finansial final ditolak; teks/tema masih boleh selama belum dibagikan |
| F-M | S3 | Total 0 bisa menampilkan “tagihan berhasil dibuat” tanpa baris | **ditutup pada kode 2026-12-15** — jalur lama `syncReportPayment` + pesan sukses tanpa syarat sudah diganti `issueReportInvoice` yang mengembalikan `no-value` (MonthlyReport sejak v1.127.0 `ee41d4a`; TagihanTab lewat hook bersama sejak T1 `37de0dc`); pesan `no-value` tampil di kedua layar. Tes regresi repo khusus total 0 belum ditambahkan; dicatat di `PEKERJAAN.md` §4 |
| F-G | S1 laten | P3 lulus satu koneksi; dua tab/data lama belum | **ditutup 2026-12-15 (K8)** — andalkan transaksi + uji dua tab + Koreksi duplikat ber-PIN; tanpa perubahan skema/unique index; duplikat lama tidak dibersihkan otomatis |
| F-D | S2 | `supplementalForReportId` tanpa produsen | **dikerjakan 2026-12-15 (K9)** — pesan mati “Tutup Bulan”/“laporan susulan” diganti; fitur laporan susulan tidak dibangun |
| F-H | S3 | Aging memakai zona perangkat; `finance.ts` terlarang | **dikerjakan 2026-12-15 (K10)** — pemanggil UI `TagihanTab`, `InvoiceRow`, `RingkasanTab`/`financialInsights` mengirim `todayWIB()`; `finance.ts` tidak disentuh; `invoicePresentation.ts` yang terlarang tetap memakai default |
| F-I | S3 | Tanpa `confirmedAt`/audit finalisasi/penerbitan | **dikerjakan 2026-12-15 (K11)** — `confirmedAt` opsional + audit `report.finalize` untuk laporan baru; laporan lama tidak di-backfill |
| F-J | S3 | `moneyGate` semula hanya 6 berkas | **ditutup untuk cakupan statis 2026-12-15** — `moneyGate.test.ts` kini membaca 12 berkas beruang + 4 berkas tanpa uang, menolak `formatRupiahDisplay()` tanpa `money.visible`/`moneyVisible`, dan lulus uji mutasi; runtime P8 tetap belum dijalankan |
| F-E | — | R14 tidak punya fitur gabungan | tidak dinilai; bukan cacat |

## 4. Matriks R1–R19

| ID | Status | Bukti |
|---|---|---|
| R1 | **lulus (fixture + browser lokal)** | `reportSessionScope.test.ts`, `finalReportGuard.test.ts`, `e2e/report-export.spec.ts`; verifikasi lokal menambah sesi susulan dan jumlah sesi laporan tidak berubah (`verify-local-final.txt`, 4A) |
| R2 | **lulus sesudah perbaikan** | `finalReportGuard.test.ts`: update/delete sesi final ditolak; upsert finansial ditolak; AI setelah shared ditolak |
| R3 | **lulus** | `reportUnlock.test.ts` (9 tes) + `e2e/report-unlock.spec.ts`; PAID/manual/paket ditolak tanpa mutasi |
| R4 | **lulus (browser lokal)** | `verify-local-final.txt` R5/R4: JPG > 10 KB, dimensi > 100 px, PDF berawalan `%PDF-`, nama berkas memuat “Andi”; pratinjau tanpa `Rp <angka>` |
| R5 | **lulus (browser lokal)** | `ReportData` tanpa field uang (`src/template/types.ts:57-82`); verifikasi lokal membuka berkas JPG/PDF nyata dan memeriksa pratinjau |
| R6 | **lulus (satu koneksi + dua tab lokal)** | `audit-p3.test.ts` berurutan & `Promise.all` = 1 baris; `verify-local-final.txt` P3 dua tab = 1 baris; `repos.test.ts` dueAt/bulan |
| R7 | **lulus** | `sessionPricing.test.ts`; tarif berubah tidak retroaktif tanpa centang; sesi tercakup tidak direprice |
| R8 | **lulus** | `sessionCountBilling.test.ts`; FIFO, kuota, lintas bulan, no-show; total = Σ cost (override dihormati) |
| R9 | **lulus** | `sessionCountBilling.test.ts`; batal mengembalikan sesi; PAID/manual ditolak |
| R10 | **lulus (dua urutan) / urutan ketiga belum** | `repos.test.ts:908-931`, `invoiceSessions.test.ts:137`; adopsi bulan penuh vs periode parsial |
| R11 | **lulus sesudah perbaikan** | `finalReportGuard.test.ts` klik lunas kedua; `repos.test.ts` kas di bulan `paidAt` |
| R12 | **lulus sesudah perbaikan** | `finalReportGuard.test.ts`: PAID ditolak di repo; UI sudah menonaktifkan input |
| R13 | **lulus (teks) / pengiriman tidak bisa** | `waBilling.test.ts`; teks tanpa “tagihan”, nominal asli; pengiriman WhatsApp nyata di luar mesin |
| R14 | **belum ada fitur** | Tidak ada aksi gabungan; jangan menilai sebagai lulus/gagal |
| R15 | **lulus sebagian** | `finance.test.ts`/`financeRows.test.ts`/`financeOverview.test.ts` 56 lulus; `getCashSummary.kasBersih` diuji; daftar “Belum dibayar” tetap memfilter bulan invoice |
| R16 | **lulus (browser lokal)** | `verify-local-final.txt` R16: CSV diunduh, header 8 kolom, setiap baris 8 field |
| R17 | **lulus (D23)** | `studentDelete.test.ts` + `audit-p9` (fixture): yatim 0, pengeluaran tanpa tautan, murid lain utuh; dialog menyebut jumlah, bukan nominal |
| R18 | **lulus (injeksi galat)** | `audit-p7`: payment gagal → 0 baris; paket gagal → laporan/tagihan 0, sesi utuh; kuota nyata belum |
| R19 | **lulus (unit + browser lokal)** | `moneyGate.test.ts`, `moneyRouteGate.test.ts`, `uangBlok.test.tsx` 34 lulus; `verify-local-final.txt` R19: setelah Kunci, nominal tidak ada di body, `title`, atau `aria-label` pada Uang, murid, dan laporan |

## 5. Yang tidak bisa dibuktikan

- **Rekonsiliasi data asli** — kata sandi arsip tidak tersedia; tidak ada klaim tentang data pemilik.
- **Perangkat** — WhatsApp nyata, PWA, kamera, unduhan, cetak, kuota penyimpanan: di luar mesin.
- **Cakupan layar kunci uang** — Uang, murid, dan laporan sudah disisir; layar lain belum satu per
  satu.
- **Keseluruhan kombinasi data** — verifikasi browser memakai fixture sintetis, bukan seluruh
  kombinasi murid/bulan/tagihan nyata.
- **`confirmedAt`** — tidak ada, sehingga “berubah setelah finalisasi” tidak bisa dipastikan dari
  data saja; guard mencegah perubahan ke depan, bukan merekonstruksi masa lalu.

## 6. Perbaikan yang dikerjakan

| Kelompok | Perubahan | Penjaga |
|---|---|---|
| A | `upsertReport` menolak perubahan finansial laporan final; teks/tema tetap boleh selama belum dibagikan | `finalReportGuard.test.ts` |
| A | `updatePaymentAmountById` menolak PAID | idem |
| A | `discardReport` menolak laporan confirmed | idem |
| A | `markPaymentTransferredById` tidak menulis ulang `paidAt` bila sudah PAID | idem |
| 1A/2A | `updateSession`/`deleteSession` menolak sesi yang sudah masuk laporan final | `finalReportGuard.test.ts` |
| 3B | `applyAiNarrativeBatch` menolak laporan yang sudah ditandai dibagikan; teks/tema laporan juga terkunci sesudah dibagikan | `finalReportGuard.test.ts` |
| 4A | `shouldUseStoredReportSnapshot` selalu snapshot untuk laporan confirmed; layar memakai snapshot juga saat dibuka lewat bulan; catatan “sesi setelah final tidak otomatis masuk” | `reportSessionScope.test.ts`, `e2e/report-export` |
| 5B | `resetInvoiceAmountToAuto` + tombol “Kembalikan ke hitungan otomatis” untuk tagihan laporan yang diedit | `invoiceAutoReset.test.ts` |
| 6 | Konfirmasi batal paket menyebut laporan sudah dibagikan | `useSessionCountBilling.ts` |
| 8B | `MonthCashSummary.kasBersih`; kartu **Kas bersih**; laba akrual ditampilkan terpisah; CSV memakai kas bersih | `repos.test.ts`, `financeOverview.test.ts`, `e2e/finance.spec.ts` |

**Gate akhir:** `npx tsc -b` ✓ · `npx eslint .` 0 error ✓ · suite **1.697 tes / 125 berkas** ✓ ·
`npm run build` ✓ · `npm run check:docs` 0 pelanggaran ✓ · Playwright fokus **11 lulus**
(`report-export`, `report-unlock`, `billing-session-count.runtime`, `session-cost-manual`,
`finance`, Chromium) · verifikasi lokal tambahan **5 lulus** (`verify-local-final.txt`: snapshot
final, isi JPG/PDF, CSV 8 kolom, kunci uang, dua tab). Bukti: `gate-*.txt`, `e2e-final.txt`,
`verify-local-final.txt`.

## 6a. Kompatibilitas data lama

Data lama **tidak dimigrasi, tidak di-backfill, dan tidak ditulis ulang** oleh versi ini:
`src/db/db.ts` tidak berubah (skema tetap v16), tidak ada upgrade callback baru, dan tidak ada
perubahan `backup.ts`/`crypto.ts`. Uji sintetis dengan bentuk data lama (laporan tanpa `status`,
tanpa `billingMode`, tanpa `periodStart/End`; pembayaran tanpa `source`/`dueAt`/`reportId`) lulus:

1. jalur baca (`getReport`, `getCashSummary`, `listInvoiceSessions`) **tidak mengubah** snapshot
   tabel students/sessions/reports/payments;
2. laporan lama tanpa status tetap dibaca sebagai **final**; sesinya tidak bisa diubah/dihapus dan
   laporan tidak bisa didiscard — ini perilaku baru yang disengaja (1A/2A), bukan perubahan data;
3. teks laporan lama masih bisa diperbaiki; `totalHours`, `totalCost`, dan `sessionIds` tidak
   berubah.

Bukti: `.design-audit/audit/2026-12-13/legacy-compat-2.txt` (3 lulus), sumber tes disimpan di
folder bukti. **Batas:** ini fixture sintetis, bukan cadangan pemilik; pemilik tetap harus memegang
salinan cadangan sebelum membuka versi baru.

## 7. Keputusan pemilik 2026-12-13

| Nomor | Keputusan | Akibat |
|---|---|---|
| 1 | **A** — sesi di laporan final tidak boleh diubah/dihapus | koreksi wajib lewat buka kunci; laporan lunas menjadi permanen |
| 2 | **A** — perubahan sesi final ditolak | termasuk durasi, tanggal, murid, biaya, narasi |
| 3 | **B** — AI/teks hanya sebelum laporan ditandai dibagikan | setelah dibagikan, teks/tema/AI ditolak |
| 4 | **A** — laporan final selalu snapshot | sesi susulan tidak otomatis masuk laporan; perlu jalur terpisah |
| 5 | **B** — sediakan “kembalikan ke otomatis” | tagihan paket yang diedit bisa dibatalkan lagi |
| 6 | Sesuai saran — konfirmasi batal paket yang sudah dibagikan | peringatan ditambahkan |
| 7 | **Tidak ada sistem otomatis no-show** | tutor mencatat sesi 1 jam + keterangan, atau menagih manual; temuan F-P ditutup sebagai keputusan |
| 8 | **B** — hitung kas murni, dengan teori akuntabilitas terbaik | kartu “Kas bersih” = uang masuk − pengeluaran; laba akrual dan piutang dijelaskan terpisah |

## 8. Batas kejujuran

- Data asli tidak diperiksa; tidak ada klaim tentang 69 laporan/63 tagihan pemilik pada putaran ini.
- Pengiriman WhatsApp, PWA, kamera, unduhan, dan cetak tidak bisa dibuktikan mesin.
- PIN Keuangan adalah gerbang tampilan, bukan enkripsi basis data.
- F-M sudah tertutup pada kode 2026-12-15: jalur lama `syncReportPayment` + pesan sukses tanpa syarat sudah tidak dipakai; kedua layar memakai `issueReportInvoice` + hook bersama yang memetakan total 0 ke `no-value` (`ee41d4a`, `37de0dc`). Yang belum: tes regresi repo khusus total 0. F-G/F-D/F-H/F-I ditutup/dikerjakan menurut K8–K11, dan F-J ditutup untuk cakupan statis 2026-12-15; bukti runtime P8 tetap belum dijalankan.
- “Lulus (kode)” berarti aturan terbaca dan tes unit/fixture lulus, bukan pemeriksaan mata di HP.

## 9. Riwayat

| Tanggal | Perubahan |
|---|---|
| 2026-12-15 | **K8–K11 dari keputusan pemilik dijalankan.** F-G ditutup tanpa perubahan skema; F-D teks mati diperbaiki tanpa fitur baru; F-H aging memakai `todayWIB()` di pemanggil UI yang diizinkan; F-I menambah `confirmedAt` opsional + audit `report.finalize` untuk laporan baru tanpa backfill. |
| 2026-12-15 | **F-J ditutup untuk cakupan statis.** `src/__tests__/moneyGate.test.ts` membaca empat berkas tambahan (12 berkas beruang + 4 berkas tanpa uang), menolak `formatRupiahDisplay()` tanpa `money.visible`/`moneyVisible`, dan lulus uji mandiri. Mutasi `formatRupiahDisplay(report.totalCost, true)` di `ReportStatusPanel.tsx` menggagalkan tes karena assertion lalu dipulihkan byte-identik. Tidak ada perubahan uang/perilaku/skema; runtime P8 belum dijalankan. |
| 2026-12-15 | **F-M ditutup pada kode lewat penelusuran ulang.** MonthlyReport sudah beralih ke `issueReportInvoice` + pesan `no-value` pada v1.127.0 (`ee41d4a`); TagihanTab beralih ke hook bersama pada T1 (`37de0dc`). Tidak ada perubahan kode pada putaran pembersihan dokumen ini; tes regresi repo khusus total 0 belum ditambahkan. |
| 2026-12-13 | Audit dijalankan: baseline, inventaris 40 penulis, P1–P9, 8 temuan S1/S2, perbaikan A + keputusan 1A–8B, gate, verifikasi browser lokal 5/5 (snapshot, JPG/PDF, CSV, kunci uang, dua tab), laporan. Data asli tidak diperiksa (kata sandi tidak tersedia). |
