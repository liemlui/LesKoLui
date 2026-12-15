> **Diarsipkan 2026-12-15.** Dokumen ini bersifat historis dan tidak lagi menjadi acuan aktif; isi dibekukan. Pengganti: [PEKERJAAN.md](../kerja/PEKERJAAN.md) dan [ATURAN-AI.md](../kerja/ATURAN-AI.md).

# AUDIT 2026-12-10 — DATA · UANG · KESTABILAN

> Status: **selesai untuk putaran 2026-12-10**. Setiap baris matriks §7 berisi lulus, gagal, atau
> belum dibuktikan; tidak ada yang dikosongkan.
> Pengawas: sesi audit. Pelaksana pekerjaan rendah: DeepSeek V4.1 Flash 1017
> (`opencode-go/deepseek-v4.1-flash`); keputusan status dan verifikasi akhir tetap pada pengawas.

## 1. Lingkup dan batas

Diperiksa: siklus data (cadangan, migrasi, hapus, batal, seri, penyimpanan, PWA, impor),
uang (durasi, pindah murid, jadwal ulang, tarif, nominal manual, CSV, total, paket, bulan),
kestabilan (rute, AI, PIN, offline, tanggal, galat render, foto, ekspor), dan kebocoran tampilan.

Sengaja **tidak** diperiksa: reset total (butir 39, keputusan D14), dua build PWA lewat Vercel
(tugas pemilik), dan perubahan apa pun pada berkas terlarang §3.

**Batas data:** salinan cadangan pemilik **diterima dan diuji** 2026-12-10
(`C:\Users\lieml\Documents\leskolui-backup-2026-12-10.jles`, 30.797.685 byte, SHA-256
`B095239A8D3FD87C7E0EE1DA88BBC6F4342560F624B9FAE2F57E92CE161CF0F3`). Impor dijalankan pada
**IndexedDB kosong di konteks peramban sekali pakai**; berkas asli tidak dipindahkan, tidak ditimpa,
dan tidak diubah. Uji hapus dan uji seri memakai salinan itu, bukan data di perangkat tutor.

## 2. Baseline

| Hal | Nilai | Bukti |
|---|---|---|
| Commit | `74a4676a38ac97b2114f7944aa3e0d4481de096a` | `.design-audit/audit/2026-12-10/baseline.txt` |
| Versi (`package.json`) | **1.118.0** | idem |
| Status git awal | `main...origin/main`; satu berkas tak terlacak milik pemilik (`docs/kerja/PROMPT-AUDIT-KIMI.md`) | idem |
| `npx tsc -b` | exit 0, 0 error | `.design-audit/audit/2026-12-10/K3-tsc.txt` |
| `npm run test:sandbox` (shim) | exit 0 — **114 berkas / 1.634 tes lulus** | `.../test-sandbox.txt` |
| `npx eslint .` | exit 0 — 0 error, 1 warning lama di `.design-audit` | `.../eslint.txt` |
| `npm run build` | exit 0 — `dist/sw.js`, 146 entri precache | `.../build.txt` |
| `npx playwright test` | **exit 1** — 99 lulus / 3 gagal / 6 dilewati. Ketiga yang gagal **lulus 3/3 saat dijalankan sendirian** (18 putaran, exit 0) → flaky beban, bukan cacat produk | `.../playwright.txt`, `.../e2e-rerun-3x.txt` |
| `npm run check:docs` | exit 0 — 45 butir, 0 pelanggaran, 106 berkas md, 279 tautan, 0 rusak | `.../check-docs-3.txt` |
| Impor cadangan pemilik | **lulus** — 10 tabel sama persis dengan `tableCounts`; 0 yatim; impor ulang tidak menggandakan; kata sandi salah tidak menulis | `.../restore-real.txt` |
| Uji data asli (D3/D4/D5/F4/F7) | lihat §4 | `.../data-checks.txt`, `.../data-checks-2.txt` |

## 3. Tabel temuan

| ID | Tingkat | Bukti | Keadaan | Pemutus |
|---|---|---|---|---|
| F1 | **ditutup 2026-12-11 (D21)** | `cancelSession` menghapus baris; jejak audit tetap. 312 baris lama bisa dibersihkan dari Pengaturan | Sesi batal tidak lagi menumpuk; riwayat tidak menampilkannya — sesuai keputusan pemilik | Pemilik |
| F2 | S3 | `src/db/repos/studentRepo.ts:191-199` vs `:183` | `captureDrafts` ikut dihapus tetapi tidak dihitung di ringkasan konfirmasi | Agen (dokumentasi) |
| F3 | **diperbaiki 2026-12-11** | `migration.test.ts`: v3→v16 tanpa baris hilang | Lubang bukti D2 ditutup | Agen |
| F4 | **diperbaiki 2026-12-11** | `deleteStudent` melepas `expenses.studentId`; diuji `studentDelete.test.ts` | Baris uang tetap, tautan yatim hilang | Agen |
| F5 | **diperbaiki 2026-12-11** | `dateInWIB` di panel status & riwayat laporan | Tanggal tidak lagi bergeser ke kemarin | Agen |
| F6 | **diperbaiki 2026-12-11 (D24)** | `App.tsx` batas galat per layar; penjaga `appErrorBoundary.test.ts` | Satu layar gagal tidak lagi mematikan navigasi | Pemilik |
| F7 | S3 (laten) | `src/db/repos/paymentRepo.ts:389`; `src/screens/payments/TagihanTab.tsx:726` | Bulan tagihan paket = bulan sesi terakhir; tutor tidak bisa memilih. **Data nyata: 0 invoice lintas bulan**, jadi belum berdampak hari ini | Pemilik (perilaku, bila muncul) |
| F8 | **diperbaiki 2026-12-11 (D24)** | `backupValidation.ts` mengenali lima field sah; penjaga di `backupValidation.test.ts` | 86 peringatan palsu hilang; field asing tetap diperingatkan | Pemilik |

## 4. Hasil matriks §7

| ID | Status | Bukti |
|---|---|---|
| D1 | **lulus (data asli)** | Impor berkas pemilik ke DB 0 baris → 22 murid · 1.393 sesi · 69 laporan · 63 tagihan · 31 pengeluaran · 39 follow-up · 17 catatan, **persis** `tableCounts`; impor kedua tidak menggandakan; 0 yatim. `.design-audit/audit/2026-12-10/restore-real.txt` |
| D2 | **lulus (2026-12-11)** | `src/__tests__/migration.test.ts` membuat DB v3, mengisi bentuk lama, lalu membuka `JurnalDB` sekarang: baris utuh, `subject`→`subjects`, periode & `dueAt` terisi |
| D3 | **lulus** (hapus eksplisit) | Data asli: murid 175 sesi/4 laporan/3 tagihan (semua lunas)/5 follow-up dihapus → semuanya 0, baris murid 0, pengeluaran total tetap 31, yatim 0. Konfirmasi + PIN `StudentActionsSheet.tsx:158,177,194`. Celah laten: F4 |
| D4 | **diganti oleh D21 (2026-12-11)** | “Batal tidak ditagih” lulus (0 dari 312 masuk laporan/invoice). Pemilik memutuskan pembatalan **tidak dicatat**: `cancelSession` kini menghapus baris + satu jejak audit, dengan penjaga `sessionCancel.test.ts` |
| D5 | **lulus (data asli)** | Seri 53 baris: sebelum = sesudah, ID sama, tanpa sesi hantu; durasi seluruh seri berubah ke 2 jam. `data-checks-2.txt` |
| D6 | lulus (kode) / sebagian | `captureSession/helpers.ts:225-242` pesan kuota/blokir; transaksi Dexie membungkus tulisan; tes rollback hanya di `createFollowUpBatch` (`repos.test.ts:715-733`). Lubang: `ManageSessionSheet.tsx:171-173` masih menampilkan `e.message` mentah |
| D7 | lulus (kode) / belum dibuktikan (perangkat) | `vite.config.ts:22` `registerType: "prompt"`; data di IndexedDB; `usePwaUpdate.ts:74-80` menunggu flush draf |
| D8 | **lulus (data asli)** | Kata sandi salah → galat, DB tetap 0 baris (tidak ada tulisan separuh). Impor ke DB berisi data → jumlah tetap sama dengan `tableCounts` (mengganti, bukan menggandakan). Konfirmasi dua tahap `BackupSection.tsx:293-306` |
| U1 | lulus (unit) / belum dibuktikan (browser) | `sessionRepo.ts:327-333`, `:876-885`; `sessionPricing.test.ts:275-316` |
| U2 | lulus (kode+unit) / browser belum dijalankan | `sessionRepo.ts:293-303`; `sessionPricing.test.ts:505-620` |
| U3 | lulus (kode+unit) | `manageSessionForm.ts:283-303`; `ManageSessionSheet.tsx:235-243`; `manageSessionSheet.test.tsx:265-281` (hanya saat nominal manual ada) |
| U4 | lulus (unit) | `helpers.ts:53-73`; `repos.test.ts:814-835` |
| U5 | lulus (unit) | `sessionPricing.test.ts:364-376` |
| U6 | lulus (kode) / tipis | `exportData.ts:79-82`; tak ada tes jumlah/urutan kolom |
| U7 | lulus (unit) | `invoiceRecovery.test.ts:739-740`; `repos.test.ts:899-902` |
| U8 | lulus (unit) | `sessionPricing.test.ts:33-75` tarif flat paket vs per jam; `sessionCountBilling.test.ts:255-329` tanpa tumpang tindih |
| U9 | gagal (paket) / lulus (manual) | `paymentRepo.ts:389` bulan paket = `periodEnd`; `TagihanTab.tsx:726`. **Data nyata: belum ada invoice lintas bulan**, jadi belum berdampak |
| S1 | belum dibuktikan | `e2e/loading-states.spec.ts` hanya Beranda kosong; tak ada data besar; rute lain tanpa bukti |
| S2 | lulus (unit) | `useAiAction.tsx:105-154` modal dulu; `useReportGeneration.test.ts:117-308` |
| S3 | lulus (kode) / sebagian | `pinLockout.ts:20` eksponensial 1→60 dtk; `localStorage` bertahan reload; tak ada tes rute |
| S4 | lulus (kode) / belum diuji | `useLiveQuery` tanpa gerbang `onLine`; galat tulis diberi pesan (`useInvoiceRecovery.ts:104-114`) |
| S5 | belum dibuktikan | `MIN_DURATION=1` (`types.ts:120`); **tak ada batas atas**; F5 geser tanggal |
| S6 | gagal | F6: satu batas galat global |
| S7 | lulus (kode) / belum diuji runtime | `foto.ts:20-28` 640 px, q0.65; tolak >50 MB (`StudentPhotoField.tsx:24`) |
| S8 | lulus (kode) / belum dibuktikan (berkas) | `useReportExport.ts:76` `Laporan-${student.name}-${period}`; `exportReport.ts:132-162`; hanya spasi yang di-escape, karakter lain tidak; tak ada tes nama/isi berkas |
| A1 | lulus (teks) | `moneyGate.test.ts:31-35` |
| A2 | lulus (kode) / penjaga tidak memindai semua berkas | `UangBlok.tsx`, `RiwayatPembayaran.tsx` memakai `MaskedMoney`; `moneyGate` hanya memindai `StudentDetail`/`SessionDetailModal` |
| A3 | lulus (kode) / belum diuji rute | `useMoneyVisible.ts:33-41`; `Payments.tsx:152-180` |
| A4 | lulus (isi) / batas perangkat | `src/template/ReportRenderer.tsx` tak memuat nominal; layar memakai `MaskedMoney`/`formatRupiahDisplay(moneyVisible)`; ekspor CSV/backup ber-PIN (`pinActions.ts:37`). Tangkapan layar OS di luar kendali aplikasi |
| T1 | sebagian | Klaim D20 punya kode+tes; klaim migrasi v16 tidak |
| T2 | lulus | `package.json` memuat `build`, `check:docs`, `test:sandbox`, `e2e`, `e2e:uiux`; `tsc`/`eslint` tersedia lewat npx |

## 4a. Flaky yang tidak dikejar

Run penuh `npx playwright test` (2026-12-10) memberi **99 lulus / 3 gagal / 6 dilewati**. Yang gagal:
`billing-session-count.runtime.spec.ts`, `finance.spec.ts`, `session-cost-manual.spec.ts` (semuanya Chromium).
Ketiganya dijalankan **sendirian tiga kali** dan **lulus seluruhnya** (1+1+6 tes × 3; 18 putaran, exit 0).
Pesan gagal pada run penuh menunjukkan klik tertahan modal "Catatan perubahan" dan banner "Datamu belum
pernah di-backup" yang menutupi elemen — pola beban/urutan, bukan kesalahan hitung. Bukti:
`.design-audit/audit/2026-12-10/e2e-rerun-3x.txt`. Tidak ada perbaikan yang dikerjakan untuk ini.

## 5. Yang tidak bisa dibuktikan

- Migrasi **DB lama → v16** (D2): tidak ada berkas DB berskema lama dan tidak ada tesnya.
- Perilaku perangkat: PWA, lockout PIN, foto besar, ekspor JPG/PDF (S3, S7, S8) — butuh perangkat.
- Pemeriksaan mata atas tampilan yang diukur tes.
- Apakah 312 sesi batal memang seharusnya tampil di riwayat (F1) — keputusan perilaku, bukan bukti.

**Batas kejujuran.** Yang sudah dibuktikan mesin: seluruh 1.634 tes unit lulus, tipe bersih, build jadi,
dokumen konsisten, dan **pemulihan berkas cadangan pemilik ke basis data kosong menghasilkan jumlah baris
yang persis sama dengan yang dideklarasikan berkas**, tanpa baris yatim, dan kata sandi salah tidak menulis
apa pun. Yang **belum** dibuktikan: migrasi dari basis data versi lama (tidak ada berkasnya), perilaku PWA/PIN/
foto/ekspor di HP pemilik, dan apakah sesi batal seharusnya tampil di riwayat. Uji hapus dan uji seri
dijalankan pada **salinan di konteks peramban sekali pakai**, bukan pada data asli; berkas asli tidak
dipindah, tidak ditimpa, dan tidak diubah.

## 6. Perbaikan yang dikerjakan

**Putaran 2026-12-11 (keputusan pemilik D21–D24).** Empat perubahan, semuanya dengan penjaga:

| Temuan | Perbaikan | Penjaga |
|---|---|---|
| F1 / D21 | `cancelSession` menghapus baris sesi terjadwal (bukan `CANCELLED`), menolak sesi yang sudah masuk laporan, tetap menulis satu jejak audit | `src/__tests__/sessionCancel.test.ts` |
| D22 | `cancelSessions` + `listScheduledBetween`; modal pembatalan masal (rentang tanggal + pilih manual) di Beranda | idem |
| D24 / F8 | daftar field sah murid di `backupValidation.ts` dilengkapi lima field | `backupValidation.test.ts` |
| D24 / F6 | batas galat **per layar** berkey pathname di `App.tsx`, fallback dengan jalan kembali | `src/__tests__/appErrorBoundary.test.ts` |

**Bersih-bersih data lama:** `purgeCancelledSessions` + tombol ber-PIN di Pengaturan → zona bahaya untuk
menghapus 312 baris `CANCELLED` lama (sesi yang masih dirujuk laporan dilewati). Tidak menyentuh `src/db/db.ts`.

**Rilis:** v1.119.0 — `package.json`, `src/lib/version.ts`, `docs/RIWAYAT-RILIS.md` (tiga berkas sekaligus).

**Gate putaran ini:** `npx tsc -b` ✓ · suite **1.645 tes / 116 berkas** ✓ · `npm run build` ✓ ·
`npm run check:docs` ✓ · Playwright spec terkait dijalankan.

### 6a. Gate sesudah audit

Lihat §2 — dijalankan sekali untuk keadaan commit `74a4676`, bukan diulang untuk perubahan kode
yang tidak ada.

## 7. Riwayat

| Tanggal | Perubahan |
|---|---|
| 2026-12-10 | Dibuat. Baseline, peta risiko, matriks §7, tujuh temuan berperingkat, dan batas kejujuran diisi dari bukti yang terkumpul. Tidak ada perubahan kode; tidak ada rilis. |
| 2026-12-11 | Empat keputusan pemilik (D21–D24) dikerjakan: pembatalan menghapus baris + pembatalan masal + pembersih sesi lama, lima field sah dikenali saat restore, batas galat per layar. Diterbitkan sebagai **v1.119.0**. Gate: tsc ✓ · suite 1.645/116 ✓ · eslint 0 error · build ✓ · check:docs ✓ · Playwright smoke + home-exit **10 lulus**. |
| 2026-12-11 | Sisa temuan dikerjakan dan diterbitkan sebagai **v1.120.0**: migrasi v3→v16 teruji (D2/F3 lulus), tanggal WIB (F5), pengeluaran tidak yatim + draf dihitung (F4/F2), nama berkas ekspor aman (S8), penjaga uang diperluas (A2). Gate: tsc ✓ · suite **1.655 tes / 119 berkas** ✓ · eslint 0 error · build ✓ · check:docs ✓ · `report-export` 2 lulus. |
| 2026-12-11 | **Empat pekerjaan sisa §4 prompt ditutup dan diterbitkan sebagai v1.121.0.** F7 (bulan tagihan paket lintas bulan dipilih tutor; tabrakan ditolak), S5 (batas atas durasi **8 jam** menurut keputusan pemilik hari itu, di buat/ubah/jadwalkan-ulang/seri), S1 (`largeDataset.test.ts`: 200 murid / 2.000 sesi, batas 10.000 ms per query, angka di `.design-audit/audit/2026-12-11/S1-large-data.txt`), A3 (`moneyRouteGate.test.ts`: PinGateForm, status hanya di memori modul, tanpa storage). P5 **tidak dikerjakan**: isian cek manual pemilik tidak diterima, jadi tidak ada butir §5 yang dicentang. Gate: tsc ✓ · suite **1667 tes / 121 berkas** ✓ · eslint 0 error · build ✓ · check:docs ✓ · `billing-session-count.runtime` 2 lulus + `session-cost-manual` 12 lulus. |
| 2026-12-13 | **Pekerjaan C3–C4 (v1.122.0–v1.124.0) diperiksa dan dikomit.** Kurikulum Cambridge Lower Secondary Science 0893, chip mood/situasi baru, lalu skor keterlibatan dipisahkan dari pemahaman (D27–D28) dan catatan AI satu gaya (D29). Izin §3 dicek: `engagement.ts`, `src/template/*`, `aiClient.draftShortNote`; `STEP_META` **tidak** disentuh. Gate: tsc ✓ · eslint 0 error · suite **1686 tes / 122 berkas** ✓ · build ✓ · check:docs ✓ · `report-export` + `session-cost-manual` **8 lulus**. |
| 2026-12-13 | **v1.125.0 — dua celah kecil ditutup.** Tanggal pembatalan masal mundur sehari (UTC vs WIB) diperbaiki dengan `plusDaysYmd` + 4 tes; pembersihan sesi lama memakai aksi audit `session.purge` berlabel sendiri; daftar murid masal memakai seluruh murid; pesan menyebut jumlah yang benar-benar dibatalkan. Gate: tsc ✓ · eslint ✓ · suite **1690 tes / 123 berkas** ✓ · build ✓ · check:docs ✓. |
