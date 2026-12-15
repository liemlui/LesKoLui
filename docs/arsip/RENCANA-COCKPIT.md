> **Diarsipkan 2026-12-15.** Dokumen ini bersifat historis dan tidak lagi menjadi acuan aktif; isi dibekukan. Pengganti: [PEKERJAAN.md](../kerja/PEKERJAAN.md) dan [ATURAN-AI.md](../kerja/ATURAN-AI.md).

# RENCANA-COCKPIT — lima layar "cockpit" dan urutan pengerjaannya

> **Sekilas.** Jenis: rencana kerja yang bisa dieksekusi. Status: berlaku sejak 2026-12-14.
> Untuk siapa: agen AI yang mengerjakan item A–E, dan pemilik yang menilai hasilnya.
> Baca kalau: akan mulai salah satu item, atau akan mengusulkan layar baru bergaya cockpit.
> **Bukan daftar pekerjaan** — daftarnya tetap `PEKERJAAN.md`, dan §4 di sana menautkan berkas ini.
> **Bukan berkas prompt** — prompt tetap satu, di `PROMPT-SESI-BERIKUTNYA.md` (aturan P1).

## 1. Keputusan bawaan — jangan ditanyakan lagi

Disetujui pemilik 2026-12-14. Ketiganya mengikat sampai pemilik mengubahnya.

| Hal | Putusan | Akibat yang mengikat |
|---|---|---|
| Letak item A | Di dalam Pengaturan → AI, **bukan** rute baru | Tidak menambah rute di `src/App.tsx`, tidak menyentuh navigasi bawah |
| Uang AI tanpa PIN | Biaya AI tetap terlihat tanpa gerbang PIN | Cockpit AI **bukan** rute uang: jangan memanggil `useMoneyVisible()`, jangan menaruhnya di `/payments` |
| Riwayat AI lokal | Diterima: hilang saat reset dan tidak ikut backup | Layar A **wajib** memuat satu kalimat batas ini, sama seperti `src/lib/backup.ts` menyebutnya |

## 2. Anatomi cockpit (syarat lolos)

Satu layar layak disebut cockpit hanya bila keenamnya ada. Contoh acuannya: panel *Current Context* DSH.

1. **Satu resource terbatas** beserta sisa atau jatahnya.
2. **Komposisi tersegmen** — resource itu pergi ke komponen apa.
3. **Angka nyata dan perkiraan** dalam satu pandangan.
4. **Daftar item sampai satuan**, bisa disaring.
5. **Delta** terhadap periode atau permintaan sebelumnya.
6. **Putusan sekali lihat** — satu kalimat status.

Yang tidak memenuhi butir 1 dan 3 bukan cockpit; jangan diberi nama cockpit.

## 3. Item, sumber data, berkas, gate

Usaha: **S** = satu berkas murni + satu panel; **M** = ditambah satu sumber data baru yang harus diukur dulu.

| Item | Tempat | Usaha | Sumber data yang sudah ada | Berkas disentuh | Gate |
|---|---|---|---|---|---|
| A | Pengaturan → AI | S | `src/lib/aiUsage.ts` · `src/lib/aiPricing.ts` · `src/lib/aiConfig.ts` · `Settings.ai.monthlyBudgetIdr` · `db.auditLog` (`action: "ai.call"`: `costIdr` · `estimatedIdr` · `aiFeature` · `timestamp`) | baru `src/lib/aiSpend.ts`, baru `src/screens/settings/AiSpendPanel.tsx`, ubah `src/screens/settings/AiSection.tsx` | G2 |
| B | Pengaturan → Aplikasi | M | `src/screens/settings/StorageUsage.tsx` · `src/lib/storageGuard.ts` · `src/lib/photoMaintenance.ts` · `Settings.lastBackupAt` · ambang banner di `src/App.tsx` | baru `src/lib/storageBreakdown.ts`, ubah `StorageUsage.tsx` | G2 |
| C | Laporan bulanan | S | `src/lib/financeOverview.ts` (`jumlahBelumDitagih` · `laporanBelumDibagikan` · `sorotan`) · `reportStatus()` di `src/db/types.ts` · `src/lib/financeRows.ts` | baru `src/lib/reportPipelineHealth.ts`, baru `src/screens/monthlyReport/ReportPipelinePanel.tsx`, ubah `src/screens/MonthlyReport.tsx` | G2 |
| D | Beranda | S | `listAllSessionsForWeek` dan `listPendingFollowUps` di `src/db/repos` (dipakai `src/screens/home/Home.tsx`) · field status sesi di `src/db/types.ts` | baru `src/lib/weekOverview.ts`, baru `src/screens/home/WeekCockpitCard.tsx`, ubah `Home.tsx` | G1 + suite |
| E | Murid → Ringkas | M | `src/lib/engagement.ts` (model D27) · `studentDetail/NilaiRapor.tsx` · `studentDetail/PerbandinganNilai.tsx` · `studentDetail/IaEeTracker.tsx` | baru `src/lib/studentCockpit.ts`, baru `src/screens/studentDetail/StudentCockpitPanel.tsx`, ubah `src/screens/StudentDetail.tsx` | G2 |

Gate dijalankan **sekali di akhir item**, dari folder `les-ko-lui/`:

- **G1** — `npx tsc -b`.
- **G2** — G1, lalu suite, lalu build. Suite wajib lewat shim, dalam proses PowerShell yang sama (ATURAN-AI §6): `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"` lalu `npm run test:sandbox`, lalu `npm run build`.
- Berkas ini disunting? tambahkan `npm run check:docs` sekali.
- `npm run e2e` dan `npm run e2e:uiux` tidak dijalankan agen pada item ini: keduanya butuh izin sandbox penuh.

## 4. Instruksi eksekusi

**Aturan untuk kelima item, tanpa kecuali.**

- Satu item = satu goal dan satu daftar todos tersendiri (ATURAN-AI §1.1), dibuat **sebelum** berkas pertama disentuh, dan goal ditutup `complete` sesudah gate hijau.
- Urutan langkah selalu sama: (1) berkas murni + tesnya, (2) sambungkan ke layar, (3) gate, (4) lapor satu kali.
- Jangan menyentuh berkas §3 ATURAN-AI, jangan menambah pustaka, jangan mengubah `vite.config.ts` atau `playwright.config.ts`.
- Rujuk berkas yang sudah ada lewat path; jangan menyalin isinya ke dokumen atau ke komponen baru.
- Angka yang bisa dihitung tidak disimpan dua kali: satu fungsi murni di `src/lib/`, dipakai layar **dan** tesnya.
- Berhenti dan lapor bila sebuah langkah menuntut berkas terlarang.

### A — Pengaturan → AI (S) · dikerjakan lebih dulu

**Goal:** "Panel pemakaian AI di Pengaturan menampilkan komposisi biaya per fitur, perkiraan versus biaya nyata, laju bulan berjalan, dan status batas B4 — tanpa mengubah angka yang sudah dihitung `aiUsage`."

**Todos:** (1) `aiSpend.ts` + tes · (2) panel + sambung ke `AiSection` · (3) kalimat batas riwayat lokal · (4) gate G2 · (5) lapor.

**Langkah:**

1. `src/lib/aiSpend.ts` — agregasi entri `ai.call` per fitur (panggilan · biaya · perkiraan · selisih), total bulan, laju harian, proyeksi akhir bulan, status terhadap `monthlyBudgetIdr`. Murni; pakai `biayaEntri()` dan `bulanDari()` dari `aiUsage`, **jangan** menghitung ulang tarif.
2. Tes `src/__tests__/aiSpend.test.ts` — tanpa entri · satu fitur · beberapa fitur (urut biaya menurun) · entri tanpa `estimatedIdr` · batas kosong (tanpa batas) · batas terlampaui · hari berjalan terlalu kecil (proyeksi tidak dihitung).
3. `src/screens/settings/AiSpendPanel.tsx` — bar tersegmen per fitur, donat dari `src/components/charts/DonutChart.tsx`, satu baris putusan, daftar item dengan delta, dan kalimat *"Riwayat ini tersimpan di perangkat ini saja; ia hilang saat data direset dan tidak ikut berkas backup."*
4. Pasang di `AiSection.tsx` **di dalam** blok `form.ai.enabled`; jangan memindahkan kolom yang sudah ada.
5. Gate G2, lapor.

**Selesai bila:** total panel sama dengan `pemakaianAiBulanIni()` untuk bulan yang sama; batas kosong tidak pernah menampilkan "terlampaui"; tidak ada rute baru; tidak ada `useMoneyVisible` di jalur ini.

**Batas yang wajib tertulis di layar:** token per panggilan tidak disimpan (hanya rupiah), dan periode tarif tidak dicatat per panggilan.

### B — Pengaturan → Aplikasi (M)

**Goal:** "Baris penyimpanan di Pengaturan menjadi cockpit kuota: komposisi pemakaian per jenis, umur backup, dan putusan risiko kehilangan data — tanpa mengubah cara aplikasi menulis atau menghapus apa pun."

**Todos:** (1) `storageBreakdown.ts` + tes · (2) panel di `StorageUsage` · (3) tombol ukur + batas waktu · (4) gate G2 · (5) lapor.

**Langkah:**

1. `src/lib/storageBreakdown.ts` — jumlahkan byte per jenis dari repositori (foto sesi · foto murid · baris data) dan umur backup dari `lastBackupAt`. `navigator.storage.estimate()` hanya untuk total, **bukan** untuk atribusi.
2. Ukur biaya pindaian lebih dulu. Bila lebih dari sekitar satu detik, panel menampilkan tombol "Ukur sekarang" dan tidak memindai saat layar dibuka.
3. Panel di `StorageUsage.tsx`: bar tersegmen · total terhadap kuota · umur backup dengan ambang 7/14 hari yang **sudah** dipakai `src/App.tsx` · satu kalimat putusan.
4. Gate G2, lapor.

**Selesai bila:** jumlah per jenis tidak melebihi total `estimate()`; bila selisihnya ada, selisih itu dijelaskan di layar; tidak ada berkas yang dihapus atau dipadatkan oleh panel ini.

### C — Laporan bulanan (S)

**Goal:** "Layar Laporan menampilkan cockpit siklus: jumlah laporan draf, laporan final tanpa PDF, sesi belum ditagih, dan tagihan yatim beserta umurnya — dengan nominal hanya di balik gerbang uang yang sudah ada."

**Todos:** (1) `reportPipelineHealth.ts` + tes · (2) panel · (3) pasang · (4) gate G2 · (5) lapor.

**Langkah:**

1. `src/lib/reportPipelineHealth.ts` — baca `buildFinanceOverview` dan `reportStatus()`; **jangan** menghitung nominal sendiri.
2. Panel `ReportPipelinePanel.tsx`: empat angka, satu daftar (murid · bulan · umur hari), dan tautan ke layar yang menangani — bukan tombol aksi baru.
3. Pasang di `MonthlyReport.tsx` pada area status, bukan di atas bilah aksi.
4. Gate G2, lapor.

**Selesai bila:** jumlah baris panel sama dengan jumlah yang dihitung `financeOverview` untuk populasi yang sama (diuji dengan fixture); tidak ada nominal tampil tanpa `useMoneyVisible()`.

### D — Beranda (S)

**Goal:** "Beranda menampilkan satu kartu ringkas minggu ini: sesi terjadwal · selesai · batal · tidak hadir, sesi selesai tanpa catatan, dan tindak lanjut menggantung — tanpa satu pun angka uang dan tanpa mendorong tombol Catat keluar layar pertama."

**Todos:** (1) `weekOverview.ts` + tes · (2) `WeekCockpitCard` · (3) pasang di `Home.tsx` · (4) G1 + suite · (5) lapor.

**Langkah:**

1. `src/lib/weekOverview.ts` — fungsi murni dari daftar sesi satu minggu + daftar tindak lanjut. Tidak ada model ketersediaan tutor baru: jangan mengarang jam kosong yang tidak pernah diisi tutor.
2. `WeekCockpitCard.tsx` — bar tersegmen status sesi, dua angka pekerjaan (tanpa catatan · tindak lanjut), satu kalimat putusan.
3. Pasang di `Home.tsx` menggantikan ruang yang sudah ada bila memungkinkan; jangan menambah blok keempat bergaya keuangan.
4. Tes sumber: komponen baru tidak memanggil `formatRupiah`/`MaskedMoney`.
5. Gate G1 + suite, lapor.

**Selesai bila:** tidak ada "Rp" di markup kartu; tombol Catat tetap terlihat tanpa menggulir pada 390 px (diukur dengan tangkapan layar sekali, bukan diklaim).

### E — Murid → Ringkas (M)

**Goal:** "Tab Ringkas murid menampilkan cockpit perhatian: skor keterlibatan terakhir beserta penyebutnya, sebaran enam sesi terakhir, tren nilai, dan status IA/EE — memakai model D27 sesuai penanda sesi, tanpa hitung ulang data lama."

**Todos:** (1) `studentCockpit.ts` + tes · (2) panel · (3) pasang di tab Ringkas · (4) gate G2 · (5) lapor.

**Langkah:**

1. `src/lib/studentCockpit.ts` — pilih model per penanda sesi, pisahkan keterlibatan dari pemahaman, sebutkan penyebut skor. Sesi tanpa indikator tidak dihitung (ATURAN-AI §5).
2. Panel `StudentCockpitPanel.tsx` — garis tren enam sesi, angka terakhir + penyebut, label pemahaman apa adanya, status IA/EE.
3. Pasang di tab Ringkas; jangan memindahkan blok Uang yang sudah ada.
4. Gate G2, lapor.

**Selesai bila:** tidak ada sesi lama yang dihitung ulang; skor model lama dan baru tidak pernah dijumlahkan dalam satu angka (diuji); angka di panel sama dengan yang dipakai laporan untuk sesi yang sama.

## 5. Urutan dan alasannya

A → B → C → D → E. **A** dulu karena datanya sudah ada dan menutup celah uang: batas B4 hari ini hanya bisa dilihat sebagai satu angka. **B** kedua karena kerugiannya paling mahal (data hilang senyap). **C** ketiga karena murah tetapi menyentuh uang dan PIN. **D** keempat karena nilainya paling tipis dibanding risiko kepadatan Beranda. **E** terakhir karena paling mahal dan terikat D27/D28.

## 6. Yang sengaja tidak diusulkan

- **Cockpit Keuangan baru.** Sudah ada di `src/screens/payments/RingkasanTab.tsx`. Yang boleh: satu tambahan ember umur piutang, bukan layar kedua dengan angka yang sama.
- **Uang di Beranda.** Dilarang ATURAN-AI §4.1; daftar bernominal tetap di Keuangan di balik PIN (K3).
- **Cockpit audit atau aktivitas.** Bukan resource terbatas; `AuditLogViewer` sudah memadai.
- **Cockpit sebagai tata letak padat baru.** Panel memakai token, grafik, dan komponen yang sudah ada.
- **Mode gelap/terang tidak termasuk.** Tidak ada item di sini yang menambah, menghidupkan, atau menyiapkan mode gelap atau mode terang; aplikasi tetap terang saja (ATURAN-AI §4.1).

## 7. Riwayat berkas ini

| Tanggal | Perubahan |
|---|---|
| 2026-12-15 | **Item D dan E selesai.** **D — Beranda:** kartu `WeekCockpitCard` di dalam blok Hari Ini menampilkan bar empat status sesi minggu ini, angka sesi selesai tanpa catatan dan tindak lanjut menggantung, serta satu kalimat putusan; fungsi murninya `weekOverview.ts`; tanpa nominal; ringkasan minggu lama di `OperationalSnapshot` diganti kartu ini; tombol Catat sesi terukur terlihat pada 390×844. **E — Ringkas murid:** panel `StudentCockpitPanel` menampilkan skor keterlibatan terakhir beserta penyebut, garis tren enam sesi terakhir, label pemahaman apa adanya, tren nilai, dan status IA/EE; fungsi murni `studentCockpit.ts` memakai helper `lib/engagement` yang sama dengan laporan, memilih model skor per penanda sesi tanpa mencampur model lama/baru, dan memakai `barisPerbandingan`/`projectProgress` yang sudah ada. Gate gabungan hijau: suite 1.801 tes / 134 berkas; tampilan belum dilihat pemilik di perangkat dan Playwright khusus cockpit belum dijalankan. |
| 2026-12-15 | **Item C selesai.** Layar Laporan kini menampilkan panel **Siklus laporan**: empat angka (laporan draf, final tanpa PDF, belum ditagih, tagihan yatim) dan satu daftar murid · bulan · umur hari dengan tautan ke laporan/Keuangan, tanpa tombol aksi baru. Berkas baru `src/lib/reportPipelineHealth.ts` + `src/__tests__/reportPipelineHealth.test.ts` dan `src/screens/monthlyReport/ReportPipelinePanel.tsx`. Nominal hanya lewat `MaskedMoney`; `financeOverview` kini memakai `reportStatus()` dan menghitung `sharedAt` sebagai sudah dibagikan, sehingga angka panel sama dengan layar Uang. **D–E belum dikerjakan.** |
| 2026-12-14 (lanjutan 2) | **Item B selesai.** Baris penyimpanan di Pengaturan → Aplikasi kini cockpit kuota: bar tersegmen empat jenis (foto sesi · foto murid · tanda tangan & logo · baris data), total terhadap kuota, umur backup berambang 7/14 hari (sama dengan banner `App.tsx`), satu kalimat putusan, dan penjelasan selisih terhadap `estimate()` sebagai cache PWA/overhead. Berkas baru `src/lib/storageBreakdown.ts` + `src/__tests__/storageBreakdown.test.ts`; `StorageUsage` menerima prop `rinci` yang hanya dipakai `AppSection`, sehingga bagian Backup tetap menampilkan bilah total saja. Ikut diperbaiki: `formatBytes()` kini mengenal GB — kuota peramban beberapa gigabyte tidak lagi terbaca "4096.0 MB". **Biaya pindaian diukur sebelum memutuskan** — 58 ms (1.000 sesi/6.000 baris audit) dan 98 ms (3.000/15.000) pada `fake-indexeddb`, diukur 2026-12-14 — jadi panel memindai saat layar dibuka, tanpa tombol "Ukur sekarang". Panel hanya membaca: penjaga sumber menolak tulisan ke basis data. **C–E belum dikerjakan.** |
| 2026-12-14 (lanjutan) | **Item A selesai.** Panel `AiSpendPanel` di Pengaturan → AI menampilkan komposisi per fitur, delta perkiraan, laju harian, proyeksi akhir bulan, status batas, dan kalimat batas riwayat lokal. Ikut diperbaiki: batas bulan pemakaian AI kini WIB (`bulanWIBdari()`), sehingga panel dan gerbang B4 memilih entri yang sama. B–E belum dikerjakan. |
| 2026-12-14 | Dibuat. Lima item A–E, keputusan bawaan pemilik (letak A · uang AI tanpa PIN · riwayat AI lokal), gate G1/G2, instruksi eksekusi per item, dan daftar yang sengaja tidak diusulkan termasuk mode gelap/terang. |
