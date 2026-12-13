# PROMPT — audit kesiapan versi besar: membuat fitur yang ada bekerja maksimal

> **Satu-satunya berkas prompt proyek ini.** Isi berkas ini diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada pertentangan,
> `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.
>
> **Untuk:** model penalaran kuat. **Tidak perlu akses repo**; konteks yang diperlukan ada di sini.
> **Sifat:** audit kesiapan, bukan pembangunan fitur. **Tanggal acuan:** 2026-12-13 · **Versi:** 1.126.0.

---

## 1. Mandat

Anda adalah **arsitek perangkat lunak senior + pengawas mutu** untuk aplikasi **Les Ko Lui**: PWA
local-first untuk jurnal les privat, data di IndexedDB (Dexie v16), tanpa server data, dipakai
dengan data murid dan uang sungguhan.

Tugas Anda **bukan** menambah fitur. Tugas Anda menjawab satu pertanyaan:

> **Apakah aplikasi ini sudah siap naik ke versi besar berikutnya — atau masih ada cacat
> signifikan yang membuat fitur yang sudah ada tidak bekerja maksimal, angka bisa salah, data lama
> bisa terganggu, atau pengguna bisa terjebak?**

Fokuskan seluruh analisis pada **fungsi yang sudah ada**: kebenaran uang, konsistensi dokumen,
jalan keluar dari setiap keadaan, ketahanan data, performa, kejelasan layar, dan kesiapan rilis.
Jangan mengusulkan fitur baru. Jangan menilai fitur yang memang tidak ada (mis. kirim laporan +
tagihan dalam satu aksi) sebagai cacat.

**Keluaran utama:** vonis **siap / belum siap** untuk versi besar, dengan daftar cacat signifikan
yang harus diperbaiki lebih dulu, urutan perbaikan, dan rencana migrasi/rollback data.

---

## 2. Fakta yang mengikat

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`; akar workspace bukan repo git |
| Stack | React + TypeScript + Vite, Dexie/IndexedDB v16, PWA, tanpa API data |
| Versi | `1.126.0` (dibaca dari `package.json`) |
| Data | seluruhnya lokal; backup `.jles` terenkripsi; tidak ada server |
| Data asli | **tidak boleh dipakai** untuk audit ini. Uji dengan fixture sintetis/salinan. Kata sandi arsip tidak boleh ditebak |
| Uji | Vitest + fake-indexeddb; Playwright; gate: `tsc`, `eslint`, suite, `build`, `check:docs`, Playwright |
| Sandbox | suite/build butuh shim `.dsh-vitest-shim.cjs` di folder induk, `NODE_OPTIONS` jalur relatif, satu proses PowerShell |
| E2E | `e2e` dan `e2e:uiux` berbagi port 5174 → berurutan |
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts` (kecuali `buildManualBillingText` menurut D19), `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt `aiClient.ts` (kecuali D12/D19/D29) |
| Larangan lain | pustaka baru, `playwright.config.ts`/`vite.config.ts` (kecuali D10), jumlah langkah wizard, mode gelap, CI |

**Keputusan final yang tidak boleh ditanyakan lagi:** B1–B4, D2, D6, D9, D11–D14, D17–D29, dan
keputusan pemilik 2026-12-13 (1A/2A/3B/4A/5B/6/7/8B, dirinci di §3). Yang boleh ditanyakan hanya
tiga hal: **uang, perilaku pengguna, hapus data**.

**Batas kejujuran:** WhatsApp nyata, PWA di HP, kamera, unduhan, cetak, dan kuota penyimpanan
perangkat di luar jangkauan mesin. PIN Keuangan adalah gerbang tampilan, bukan enkripsi database.

---

## 3. Keadaan setelah audit 2026-12-13

### 3.1 Yang sudah diperbaiki (v1.126.0)

- Laporan final mengunci sesinya: `updateSession`/`deleteSession` menolak sesi yang sudah masuk
  laporan final.
- `upsertReport` menolak perubahan cakupan/total/periode/murid pada laporan final; teks/tema masih
  boleh selama belum dibagikan.
- Laporan final selalu memakai snapshot `sessionIds`; sesi susulan tidak otomatis masuk.
- `applyAiNarrativeBatch` dan perubahan teks/tema ditolak setelah laporan ditandai dibagikan.
- `updatePaymentAmountById` menolak invoice `PAID`; klik “lunas” kedua tidak memindahkan `paidAt`.
- `discardReport` menolak laporan confirmed.
- Tagihan paket yang diedit punya tombol **Kembalikan ke hitungan otomatis**.
- Batal tagihan paket yang laporannya sudah dibagikan memberi peringatan.
- Rekap memisahkan **Kas bersih** (uang masuk − pengeluaran) dari **laba akrual**; CSV memakai
  kas bersih.
- No-show tidak diotomatiskan (keputusan pemilik): tutor mencatat sesi 1 jam + keterangan atau
  menagih manual.

### 3.2 Yang masih terbuka (jangan dianggap selesai)

- **F-M:** laporan bertotal 0 bisa menampilkan “tagihan berhasil dibuat” tanpa baris tagihan.
- **F-G:** satu laporan bisa punya lebih dari satu tagihan; belum ada unique index; data lama
  mungkin sudah duplikat; dua tab sudah diuji lulus di fixture, tetapi belum semua kombinasi.
- **F-D:** `supplementalForReportId` ada di tipe/guard tetapi **tidak ada produsen**; pesan
  “laporan susulan” menunjuk jalan yang belum ada.
- **F-H:** aging memakai zona waktu perangkat; `src/lib/finance.ts` terlarang.
- **F-I:** tidak ada `confirmedAt`/audit finalisasi dan penerbitan invoice.
- **F-J:** `moneyGate` memindai 6 berkas; beberapa layar ber-MaskedMoney belum masuk penjaga statis.
- **R14:** tidak ada aksi gabungan kirim laporan + tagihan; bukan cacat, jangan dinilai.
- Sesi susulan setelah laporan final tidak punya jalur tagih otomatis; ini konsekuensi 4A, bukan
  bug yang boleh “diperbaiki” tanpa keputusan pemilik.

### 3.3 Yang belum dibuktikan

- Rekonsiliasi data asli (kata sandi arsip tidak tersedia; data asli tidak dipakai).
- Perilaku perangkat: WhatsApp, PWA, kamera, unduhan, cetak, kuota.
- Skala besar di luar 200 murid / 2.000 sesi; performa layar laporan/tagihan pada data nyata.
- Beberapa kombinasi status lama/legacy dan invoice manual yang belum pernah muncul di data nyata.

**Bukti audit sebelumnya:** `docs/kerja/AUDIT-2026-12-13-LAPORAN-TAGIHAN.md` dan
`.design-audit/audit/2026-12-13/`. Jangan percaya ringkasan; buka `berkas:baris` bila tersedia.

---

## 4. Area audit mendalam

Periksa **fungsi yang ada** di area berikut. Untuk tiap area: cari jalan buntu, angka yang bisa
salah, data yang bisa berubah diam-diam, kegagalan senyap, dan layar yang menyesatkan.

### A. Kebenaran uang dan akuntansi
- `Session.cost`, `costOverride`, `rateSnapshot`; `sessionCost` satu-satunya rumus.
- Total laporan final vs sesi; total tagihan vs laporan; nominal manual; paket N pertemuan;
  no-show; pembulatan; alokasi ke bulan sesi.
- **Kas vs akrual:** pastikan semua layar/ekspor konsisten. `getCashSummary` sekarang punya
  `kasBersih` dan `laba`; cari tempat yang masih memakai `laba` sebagai “kas” atau mencampur
  keduanya (`RekapTab`, `RingkasanTab`, `UangBeranda`, `financeOverview`, `financialInsights`,
  CSV, teks AI). Nilai apakah “piutang” dan “selisih pendapatan−kas” masih membingungkan lintas
  tahun.
- **Alokasi historis:** `allocatePaymentToMonths` memakai tanggal/biaya sesi live. Setelah guard
  final, apakah masih ada jalur yang menggeser pendapatan bulan lampau? Periksa invoice PAID
  dengan sesi legacy, edit sebelum final, atau data tanpa laporan.
- **Tagihan manual vs laporan:** urutan pembuatan, adopsi bulan penuh, invoice manual yang
  berdampingan, nominal yang tidak boleh dihitung ulang.
- **Paket:** FIFO, kuota, lintas bulan, sisa paket, pembatalan, pemulihan, kebijakan transisi,
  reset ke otomatis. Cari keadaan yang membuat sesi tidak bisa kembali ke antrean.

### B. Konsistensi dokumen dan snapshot
- Laporan final: keanggotaan (`sessionIds`) dan isi (durasi, mapel, catatan, narasi) harus sama
  dengan yang dikirim. Cari jalur tulis lain yang belum dijaga: `aiRepo`, `updateSeriesSessions`,
  `CaptureSession`, `shrinkSessionPhotos`, pemulihan backup, atau layar lain.
- Laporan dibuka lewat `reportId` vs lewat bulan: apakah hasilnya sama?
- Ekspor JPG/PDF/WA: apakah memakai snapshot dan bukan data live? Apakah nama/isi berkas benar?
- Laporan lama tanpa status: apakah diperlakukan konsisten sebagai final di semua layar dan guard?
- Laporan susulan: karena belum ada produsen, apakah ada pesan yang menyesatkan atau sesi yang
  tidak bisa ditagih?

### C. Mesin keadaan dan jalan keluar
- Draft → final → dibagikan → buka kunci; invoice UNPAID/PAID/manual; batal/pulihkan; paket;
  edit nominal; hapus murid; hapus laporan; no-show; sesi seri; jadwal ulang.
- Cari **dead end**: tindakan yang membuat pengguna tidak punya jalan kembali tanpa restore.
- Cari **konfirmasi yang tidak menyebut akibat** atau tombol yang mati tanpa alasan.
- **Kandidat yang belum diperiksa:** `cancelSeriesSessions` masih menulis status `CANCELLED`,
  sedangkan `cancelSession`/`cancelSessions` menghapus baris (D21). Apakah pembatalan seri
  meninggalkan data yang seharusnya tidak ada? Apakah UI menyebut bedanya?
- Cari tulisan langsung ke `db.sessions/reports/payments` yang melewati guard baru.

### D. Data lama, migrasi, backup, dan rollback
- Skema tetap v16; tidak ada migrasi baru. Apakah ada perubahan perilaku yang membuat data lama
  tidak bisa dibaca/diperbaiki?
- Uji bentuk lama: laporan tanpa `status`, tanpa `billingMode`, tanpa `periodStart/End`; pembayaran
  tanpa `source`/`dueAt`/`reportId`; sesi lama; laporan statusless; invoice legacy.
- Jalur baca tidak boleh menulis. Jalur tulis harus menolak atau mempertahankan angka lama.
- Backup/restore: apakah berkas lama masih bisa dipulihkan? Apakah data baru (jika ada field baru)
  aman bila di-restore ke versi lama? Apa rencana **migrasi v2** dan **rollback**-nya?
- V2: field/tabel baru apa yang benar-benar perlu? Apakah bisa tanpa migrasi? Jika perlu, tulis
  urutan migrasi, guard, dan uji rollback.

### E. Ketahanan dan kegagalan
- Offline, quota penuh, IndexedDB error, tab ganda, PWA update saat menulis, transaksi gagal di
  tengah, data lama yang rusak.
- Apakah setiap tulisan multi-tabel atomik? Apakah kegagalan meninggalkan baris separuh?
- Apakah pengguna mendapat pesan yang jelas dan bisa mengulang tanpa menggandakan data?

### F. Performa dan skala
- `getCashSummary` memuat seluruh sesi; `listAllBillableSessions`; laporan dengan banyak sesi;
  `useLiveQuery` yang memuat ulang; foto/Blob; jumlah tagihan.
- Uji 200 murid / 2.000 sesi sudah ada; cari query O(n) baru, render berat, atau memori di layar
  Rekap/Tagihan/Laporan.
- Apakah angka besar (ribuan baris) masih wajar di HP? Jangan mengoptimasi tanpa mengukur.

### G. Layar, kejelasan, dan aksesibilitas
- Setiap status punya alasan yang terlihat; tombol mati menyebut sebabnya; kesalahan punya jalan
  keluar.
- Label uang/kas/akrual/piutang konsisten; tidak ada istilah “Sisa kas” untuk angka akrual.
- Empty state, loading, error state, konfirmasi, dan fokus keyboard.
- Target sentuh, teks 15 px, light-only, tanpa mode gelap.
- **Jangan menambah fitur**; perbaiki kejelasan dan jalan keluar yang sudah ada.

### H. Keamanan dan privasi
- PIN adalah gerbang UI, bukan enkripsi database. Apakah ada klaim/tombol yang membuat pengguna
  mengira data terenkripsi?
- PII di IndexedDB, backup, ekspor CSV/PDF, dan audit log; apakah ada kebocoran ke layar tanpa
  gerbang atau ke pesan keluar?
- Backup/restore password; audit log lokal tidak ikut backup.

### I. Tes dan kesiapan rilis
- Tes mana yang benar-benar membuktikan aturan, dan mana yang hanya menguji permukaan?
- Gate: `tsc`, `eslint`, suite, `build`, `check:docs`, Playwright. Cari flake beban, tes yang
  hanya lulus sendirian, dan tes yang tidak pernah gagal.
- Apakah ada tes yang **harus gagal** bila cacat kembali? Apakah ada jalur tanpa tes?
- Dokumen: versi, jumlah tes, riwayat rilis, `SERAH-TERIMA`, `PEKERJAAN` §4. Apakah ada klaim
  yang tidak bisa dibuktikan?
- Rilis v2: tiga berkas versi, backup sebelum upgrade, rollback, komunikasi perubahan perilaku.

### J. Arsitektur dan utang teknis
- Di mana aturan uang ditegakkan? Apakah masih ada penulis yang melewati batas?
- Fungsi legacy yang masih bisa menulis `PAID`/nominal (`upsertPayment`, `markPaymentTransferred`,
  `updatePaymentAmount`) — masih dipakai atau hanya tes/seed?
- Kode mati/duplikat: `waAllRows`, `useNarrativeAutosave`, helper bernama menyesatkan
  (`packageCoveredSessionIds`), perhitungan kas ganda.
- Berkas besar, ketergantungan pada layar, dan cara membuat aturan tetap satu sumber tanpa
  menambah fitur.

---

## 5. Yang harus Anda hasilkan

Tulis dalam **Bahasa Indonesia**, Markdown, siap dipakai pemilik. Bedakan tegas **bukti**,
**dugaan**, dan **keputusan pemilik**. Jangan menyalin log panjang.

### Hasil 1 — Vonis kesiapan
- **Siap / belum siap** naik versi besar, dengan 5 alasan terkuat.
- Apa arti “versi besar” untuk aplikasi ini: perubahan skema, perubahan perilaku, atau hanya
  nomor versi? Apakah kenaikan itu memang perlu?
- Tiga hal yang **wajib** selesai sebelum v2; tiga hal yang **boleh** menyusul.

### Hasil 2 — Cacat signifikan (bukan fitur)
Tabel: ID · tingkat (S0–S3) · bukti (`berkas:baris`, tes, atau skenario) · dampak uang/data/
pengguna · apakah sudah ada tes · usulan perbaikan minimal · keputusan pemilik?
Urutkan berdasarkan risiko, bukan kemudahan. Jangan mengusulkan fitur baru.

### Hasil 3 — “Fitur bekerja maksimal”
Untuk setiap alur utama (laporan, tagihan, paket, kirim, lunas, rekap, hapus, buka kunci,
no-show, data lama), tulis:
- apakah alur bisa diselesaikan tanpa jalan buntu;
- apa yang terjadi saat gagal/offline/tab ganda;
- apakah angka dan dokumen konsisten;
- apa yang masih membingungkan di layar;
- satu tes/verifikasi yang membuktikannya.

### Hasil 4 — Arsitektur dan invarian
Untuk I1–I12 (satu sesi satu laporan; satu laporan satu tagihan; PAID tidak berubah; final beku;
invoice = laporan; biaya sesi; alokasi; yatim; kunci uang; paket FIFO; dokumen = baris; audit):
- status penjagaan, celah, dan tes reproduksi;
- satu perubahan arsitektur terkecil yang menutup paling banyak celah, **tanpa** migrasi besar;
- trade-off dan apa yang tidak boleh dilakukan (mis. unique index tanpa pembersihan data).

### Hasil 5 — Rencana v2 dan data lama
- Apakah v2 butuh migrasi skema? Jika ya: field/tabel, urutan, guard, uji, rollback.
- Apakah data lama tetap terbaca dan tidak ditulis ulang? Bagaimana membuktikannya?
- Backup sebelum upgrade, restore, dan kompatibilitas berkas lama.
- Apa yang harus dikomunikasikan ke pemilik karena perilakunya berubah (mis. laporan final
  terkunci, kas vs akrual, no-show manual)?

### Hasil 6 — Rencana audit/perbaikan
- Maksimal **3 paket paralel**; satu paket = satu pertanyaan yang bisa dijawab lulus/gagal.
- Untuk tiap paket: sasaran · berkas:baris · langkah · bukti · larangan · batas · syarat berhenti.
- Tentukan mana yang supervisor wajib buka sendiri.
- Urutkan gelombang berdasarkan risiko uang/data.

### Hasil 7 — Kesiapan rilis
Checklist go/no-go: gate, tes, performa, data lama, backup, rollback, dokumen, versi, flake,
perangkat. Sebutkan apa yang **belum** bisa dibuktikan mesin.

### Hasil 8 — Keputusan pemilik
Maksimal 7 pertanyaan; hanya uang/perilaku/hapus data. Jangan menanyakan ulang D23 atau R14.
Sertakan pilihan jawaban dan konsekuensinya.

---

## 6. Format keluaran

Gunakan urutan Hasil 1–8. Tabel padat. Di akhir, jawab eksplisit:

- **Apa yang paling mungkin membuat rilis v2 merusak data/uang?**
- **Satu cacat yang wajib diperbaiki lebih dulu, dan mengapa?**
- **Satu hal yang tidak boleh dimigrasikan/diubah tanpa bukti?**
- **Apa yang masih “belum terbukti” dan tidak boleh diklaim selesai?**

---

## 7. Larangan

1. Jangan menulis kode atau patch; rancang dan beri contoh assertion.
2. Jangan mengusulkan fitur baru. Fokus pada fitur yang ada bekerja maksimal.
3. Jangan menyentuh berkas terlarang; jika solusi membutuhkannya, tulis “butuh keputusan pemilik”.
4. Jangan memakai data asli atau kata sandi arsip; gunakan salinan/fixture sintetis.
5. Jangan menambah pustaka, mengubah config Playwright/Vite, jumlah langkah wizard, mode gelap,
   atau CI.
6. Jangan mengklaim menjalankan sesuatu yang tidak dijalankan. Tulis “belum terbukti”.
7. Jangan menyalin log panjang; tunjuk path.
8. Jangan menomori ulang bagian dokumen atau menyarankan menghapus dokumen kerja.
9. Jangan `git add -A`; jangan menyarankan reset total (D14).
10. Jangan menanyakan ulang keputusan final (B1–B4, D2, D9, D11–D14, D17–D29, 1A/2A/3B/4A/5B/6/7/8B).

---

## 8. Peta berkas untuk verifikasi

| Kebutuhan | Berkas:baris |
|---|---|
| Skema & index | `src/db/db.ts:79-117` |
| Tipe & status | `src/db/types.ts:30-90`, `:276-460` |
| Biaya sesi/override | `src/db/repos/sessionRepo.ts:88-107`, `:271-365` |
| Guard sesi final | `src/db/repos/sessionRepo.ts:271-365`, `:715-805` |
| Laporan final/beku | `src/db/repos/reportRepo.ts:60-77,152-156,182-253,384-403` |
| Snapshot vs live | `src/lib/reportSessionScope.ts:11-147`; `src/screens/MonthlyReport.tsx:177-189,317-414` |
| Tagihan dari laporan | `src/db/repos/paymentRepo.ts:194-273` |
| Paket N / batal / reset | `src/db/repos/paymentRepo.ts:320-493,610-672`; `:1191-1230` |
| Lunas/edit nominal | `src/db/repos/paymentRepo.ts:1170-1200` |
| Rekap/kas | `src/db/repos/paymentRepo.ts:1211-1345`; `src/screens/payments/RekapTab.tsx` |
| Aging | `src/lib/finance.ts:51-117` (terlarang) |
| Hapus murid | `src/db/repos/studentRepo.ts:167-190` |
| Ekspor laporan | `src/screens/monthlyReport/useReportExport.ts`; `src/lib/exportReport.ts` |
| WA tagihan | `src/lib/waBilling.ts`; `src/lib/invoicePresentation.ts` |
| Kunci uang | `src/hooks/useMoneyVisible.ts`; `src/lib/moneyDisplay.ts`; `src/__tests__/moneyGate.test.ts` |
| Tes penjaga baru | `src/__tests__/finalReportGuard.test.ts`, `invoiceAutoReset.test.ts` |
| Laporan audit | `docs/kerja/AUDIT-2026-12-13-LAPORAN-TAGIHAN.md` |

**Definisi yang harus dipakai konsisten:**
- Laporan biasa mengikat = `status === "confirmed"` eksplisit, atau statusless dengan invoice
  terlindungi (PAID/manual). Laporan paket mengikat = `reportStatus() === "confirmed"` dan punya
  invoice.
- Tagihan aktif = baris `Payment` yang ada; pembatalan menghapus baris; snapshot pemulihan adalah
  audit, bukan tagihan.
- Draft tidak mengikat.
- Manual/legacy tanpa `reportId` bukan yatim; hanya `reportId` yang menunjuk laporan hilang yang
  yatim.
- Kas ≠ akrual. `kasBersih = realisasi − pengeluaran`; `laba = pendapatan − pengeluaran`.
  Jangan menyebut laba akrual sebagai kas.

---

## Mulai.

Baca mandat, fakta, dan keadaan §3. Jangan percaya ringkasan. Cari cacat signifikan pada fitur
yang **sudah ada**, nilai kesiapan versi besar, dan beri vonis yang bisa dieksekusi.
