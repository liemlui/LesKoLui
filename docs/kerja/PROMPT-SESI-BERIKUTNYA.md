# PROMPT-SESI-BERIKUTNYA — P5: 45 belum terbukti; C4 selesai

> **Ini satu-satunya berkas prompt proyek ini.** Setiap prompt baru mengganti isi berkas ini.
> Dilarang membuat `PROMPT-*.md` baru di folder mana pun, termasuk `docs/arsip/` (`ATURAN-AI.md` §9 P1).
> **Bukan daftar pekerjaan.** Daftar tetap `PEKERJAAN.md`; kalau isi di sini bertentangan dengan
> `ATURAN-AI.md` atau `PEKERJAAN.md`, dua berkas itu yang menang.

> **Sekilas.** Jenis: prompt kerja lanjutan. Status: diperbarui 2026-12-11 setelah C3 D27–D28
> dan C4 D29 disiapkan sebagai v1.124.0 lokal (belum commit/push), P6 ditutup, dan isian P5 pemilik diterima.
> Versi rilis tetap dibaca dari `package.json`; periksa juga `git status -sb` sebelum menyimpulkan.
> Untuk siapa: AI pengawas yang memimpin, dengan subagen sebagai pelaksana.

---

## Salinan mulai di sini

Anda adalah **pengawas** untuk aplikasi **Les Ko Lui** (jurnal les privat, PWA lokal-first,
IndexedDB lewat Dexie, tanpa server data). Aplikasi sudah dipakai dengan data murid sungguhan.

Perubahan C3 D27–D28 sudah diimplementasikan dan divalidasi; versi v1.124.0 disiapkan lokal,
**belum commit/push**. Putaran 2026-12-11 juga menutup **P6** dan menerima **isian P5 pemilik**:
**tujuh butir LULUS dicentang** (1 · 2 · 3 · 7 · 8 · 9 · 42) dan **butir 45 GAGAL**. Catatan pemilik
pada butir 2 · 7 · 8 · 9 · 42 bukan kelulusan yang perlu diuji ulang, melainkan **lima pekerjaan
baru** yang sudah dicatat di `PEKERJAAN.md` §4. **45-C1** kini memiliki pilihan Cambridge Lower
Secondary Science (0893) dan katalog awal Stage 7 yang terpisah dari IGCSE; isinya hanya enam
strand pada halaman kurikulum publik, bukan learning objectives Stage 7 lengkap. Jangan mengerjakan
ulang butir yang sudah LULUS.

### 1. Fakta yang tidak perlu dicari ulang

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`. Akar workspace bukan repo git. |
| Versi | dibaca dari `package.json`; jangan mengutip angka dari dokumen. |
| Jumlah tes | dibaca dari keluaran `npm run test:sandbox`; jangan mengutip dari dokumen. |
| Keadaan terakhir | periksa sendiri dengan `git status -sb` dan `git log -1`; jangan percaya hash yang ditulis di sini. |
| Gate | `npx tsc -b` · `npx eslint .` · `npm run test:sandbox` · `npm run build` · `npm run check:docs` · `npx playwright test` |
| Suite di sandbox | `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"; npm run test:sandbox` — jalur **relatif**, satu proses PowerShell. |
| E2E | `e2e` dan `e2e:uiux` memakai port 5174 yang sama: **berurutan**, jangan bersamaan. |
| Dev server | jangan jalankan server kedua di repo yang sama tanpa `cacheDir` terpisah. |
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt di `src/lib/aiClient.ts` — kecuali pengecualian terarah D12/D19/D27/D28/D29 atau keputusan baru. |
| Larangan lain | menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts`, mengubah enam langkah wizard, mode gelap, CI. |
| Reset total | butir 39 dilewati pemilik (D14). Jangan dijalankan. |
| Data pemilik | `leskolui-backup-2026-12-10.jles` hanya untuk dibaca/diimpor ke **profil sekali pakai**. Pemilik kemudian memberi lokasi backup 2026-12-11 di luar workspace; yang terakhir hanya diperiksa metadatanya dan belum diimpor. Jangan memindahkan, menimpa, atau mengompres ulang backup asli. Jangan meminta kata sandi backup di chat; jika akses aman tidak tersedia, minta cuplikan anonim yang dibuat pemilik dari salinan. |
| Bukti P5/P6 | `.design-audit/audit/2026-12-11/` (panduan-cek-manual.html · Playwright-P6.txt · playwright-p5-45.txt · check-docs-p6.txt). Boleh dibaca; hapus hanya sesudah rilis berikutnya dan tidak lagi dirujuk (`ATURAN-AI.md` §9 P3). |

### Gerbang pemahaman — wajib sebelum investigasi

Sebelum menjalankan perintah, membuka backup, memakai browser, atau mengubah berkas:

1. Baca penuh `ATURAN-AI.md`, lalu baca `PEKERJAAN.md` bagian 45, kepala dan §4.18–§4.19
   `SERAH-TERIMA.md`, serta bagian 45-A/45-B prompt ini. `ATURAN-AI.md` menang jika ada konflik.
2. Sampaikan kepada pemilik tabel **Fakta yang saya pahami / Status bukti / Yang belum diketahui**.
   Tabel minimal harus memuat:
   - Jadwal berulang Marcia dipindah ke Sofia dari Beranda dengan cakupan **"Sesi ini"**;
     sesi lalu dicatat biasa; selisih diketahui saat rekap bulanan, beberapa sesi Sofia tampak
     berbiaya seperti tarif Marcia, kemudian dikoreksi manual, laporan diterbitkan, dan tagihan
     lunas.
   - Pemilik memakai PWA HP dan hanya ingat versi saat itu "lama, bukan Desember"; versi tepat dan
     status pembaruan/cache tidak diketahui.
   - Pemilik menyatakan tarif tujuan ada dan tidak ada nominal manual; kondisi sesi/data aktual
     belum diperiksa.
   - Bukti lokal saat ini: spec transfer satu sesi **4/4**; uji sintetis seri "Semua seri" **1/1**;
     seri "Sesi ini" **1/1** (baris target berubah, saudara tetap). Semuanya memakai Chromium
     lokal, bukan PWA/versi HP. Spec sementara dan `test-results/` telah dibersihkan.
   - v1.118.0 dirilis 2026-11-08 dan sudah memuat perbaikan transfer harga, termasuk
     `null` sebagai otomatis; karena itu "versi lama, bukan Desember" belum membuktikan PWA
     memakai build sebelum perbaikan. `vite.config.ts:22` saat ini memakai `registerType: "prompt"`;
     update tertunda adalah **hipotesis**, bukan sebab terbukti.
   - Pemilik menyetujui bentuk B **hanya untuk jadwal mendatang**, satu baris, tanggal/jam/durasi
     dipertahankan, label "Batalkan dan buat jadwal baru"; ini bukan izin mengubah sesi historis
     yang sudah dilaporkan/dibayar. B tetap terkunci sampai sebab 45-A terbukti.
3. Tandai setiap butir sebagai **fakta pemilik**, **bukti kode/tes**, **hipotesis**, atau
   **belum diketahui**. Jangan menyajikan dugaan versi PWA sebagai solusi terkonfirmasi.
4. Minta pemilik mengoreksi hanya jika tabel itu salah atau ada salah pengertian penting. Jangan
   menanyakan ulang langkah, cakupan seri, status nominal manual, status laporan/tagihan, atau
   persetujuan B yang sudah dijawab. Setelah koreksi/konfirmasi, lanjutkan investigasi baca-saja;
   jangan menunggu persetujuan kedua untuk langkah baca-saja. Tetap minta keputusan baru sebelum
   tindakan yang belum diizinkan.

### 2. Hukum yang tidak boleh dilanggar

1. Baca `ATURAN-AI.md` lebih dulu, penuh. Berkas itu menang atas prompt ini.
2. Jangan menyentuh data asli pemilik. Semua uji tulis memakai salinan/profil sekali pakai.
3. Jangan mengubah kode tanpa dasar temuan yang terbukti. Cacat lain: laporkan, jangan diperbaiki diam-diam.
4. Jangan menghapus atau menyingkat dokumen. Tambahkan temuan ke `PEKERJAAN.md` §4 dengan tanggal + sumber.
5. Jangan menomori ulang bagian dokumen.
6. Jangan `git add -A`. Periksa `git status -sb` dan `git log -1` sebelum menyimpulkan.
7. Jangan memakai `Set-Content`. Tulis UTF-8 tanpa BOM, akhir baris LF.
8. Jangan menambah penjaga/pustaka/konfigurasi tanpa keputusan pemilik.
9. Jangan mengklaim sudah menjalankan sesuatu yang tidak dijalankan. "Tidak bisa dibuktikan" sah.
10. Sebelum menutup tugas: hapus `test-results/`, skrip sekali pakai, dan artefak sementara
    (`ATURAN-AI.md` §9 P2). Bukti yang masih dirujuk laporan boleh tinggal di
    `.design-audit/audit/<tanggal>/` sampai rilis berikutnya (P3).

### 3. Cara memakai subagen (diizinkan, dan diharapkan)

| Aturan | Ketentuan |
|---|---|
| Model | pekerjaan rendah memakai **DeepSeek V4.1 Flash 1017** (`opencode-go/deepseek-v4.1-flash`) secara eksplisit di parameter `model`. Jangan biarkan subagen memakai model bawaan tanpa disebut. |
| Ukuran paket | **satu paket = satu pertanyaan yang bisa dijawab lulus/gagal**. Maksimal 3 paket berjalan bersamaan. |
| Isi paket | sasaran satu kalimat · berkas:baris yang wajib dibaca · langkah persis · bukti yang harus dikembalikan (tabel) · larangan · batas berkas/perintah · syarat berhenti. |
| Bukti | subagen menulis keluaran mentah ke `.design-audit/audit/<tanggal>/<nama>.txt` dan mengembalikan **ringkasan tabel**, bukan salinan panjang. |
| Verifikasi | Anda **wajib** membuka sendiri minimal satu klaim kunci per paket (berkas:baris atau keluaran perintah). Ringkasan subagen bukan bukti. |
| Larangan subagen | mengubah kode, menghapus data, menjalankan reset, memakai profil pemilik, mengarang hasil uji. |
| Bila gagal format | kembalikan paket yang sama dengan satu koreksi; jangan menulis paket baru yang lebih longgar. |

### 4. Pekerjaan yang harus diselesaikan

Urutannya mengikat. Selesaikan satu sampai buktinya jelas sebelum pindah ke berikutnya.

#### 45-A — Reproduksi butir 45 sebelum menyentuh kode

- **Masalah.** Pemilik: *"saya pernah ganti murid dengan ubah dropdown murid di sesi terkait, tapi
  tarif nya masih nominal tarif lama itu... Harusnya jika murid berubah maka sesi dari murid lama di
  batalkan sesi, batalkan sesi tidak masuk ke database dan betul di hilangkan."*
- **Sasaran.** Buktikan **penyebab** gejala itu pada data/salinan, bukan menebak.
- **Langkah persis.**
  1. Baca ulang (jangan menganggap riwayat sesi sebagai bukti kode terkini):
     `src/db/repos/sessionRepo.ts:184-238` (`markSessionDone`), `:271-365` (`updateSession`),
     `:927-979` (`updateSeriesSessions`), `src/screens/home/manageSessionForm.ts:128-146`,
     `src/screens/home/ManageSessionSheet.tsx:186-289`, `src/db/repos/paymentRepo.ts:400-435`
     (total laporan), `src/db/repos/reportRepo.ts:48-75` (pembekuan laporan), `vite.config.ts:20-24`,
     dan `src/hooks/usePwaUpdate.ts:1-80`. Catat file:baris untuk setiap hubungan sebab-akibat.
  2. Tes ini **sudah dijalankan**; jangan mengulang tanpa perubahan atau sasaran baru:
     `npx playwright test e2e/session-transfer-pricing.spec.ts --project=chromium` **4 lulus**;
     dua spec sementara di server lokal menguji "Semua seri" (**1 lulus**) dan "Sesi ini"
     (**1 lulus**). Tes terakhir memastikan sesi saudara tidak ikut berubah. Semua spec sementara
     sudah dihapus. Hasil-hasil itu hanya membuktikan build saat ini di Chromium lokal.
  3. Telusuri hipotesis dengan matriks **Hipotesis / Bukti yang mendukung / Bukti yang
     membantah / Data minimum untuk memutuskan**:
     - PWA memakai build sebelum v1.118.0 atau update menunggu persetujuan; cocok hanya jika versi
       saat kejadian memang sebelum v1.118.0. "Bukan Desember" tidak cukup.
     - Baris sesi mempunyai `costOverride: null`/nilai lama yang ditafsirkan berbeda oleh build
       lama; jangan menyimpulkan nominal manual hanya dari ingatan. Bedakan `null`, `undefined`,
       0, dan angka positif berdasarkan helper domain yang berlaku pada versi itu.
     - Transfer satu sesi dalam seri dan penutupan `markSessionDone` menggunakan snapshot berbeda
       dari ekspektasi; cocokkan student ID, series ID, snapshot, biaya, status, dan waktu.
     - Total laporan yang dibekukan atau tagihan manual berbeda dari jumlah biaya sesi; periksa
       `report.sessionIds`, `report.totalCost`, `payment.source/status/totalCost` dan waktu
       finalisasi/pembayaran, jangan menganggap semua nominal berasal dari hitung ulang laporan.
  4. Backup 2026-12-11 yang disebut pemilik berada di luar workspace, hanya metadata yang
     diperiksa, dan belum diimpor. Pastikan tanggal backup memang mencakup keadaan **sebelum**
     sesi dikoreksi; backup sesudah koreksi tidak bisa membuktikan nilai sebelum koreksi.
     Jangan menyentuh backup asli atau meminta kata sandinya di chat. Hanya jika tersedia salinan
     yang sah dan profil sekali pakai yang terisolasi, periksa data anonim berikut:
     `students.hourlyRate`/`billingPolicy`; `sessions.id` pseudonim, `studentId`, `status`,
     `date`, `time`, `durationHours`, `seriesId`, `cost`, `costOverride`, `rateSnapshot`;
     `reports.status`, `sessionIds`, `totalCost`, `month`; `payments.reportId`, `status`,
     `source`, `totalCost`, `month`. Jangan menampilkan nama, kontak, narasi, foto, atau isi
     privat lain di keluaran. Jika bukti sebelum koreksi tidak tersedia, catat batas itu dan minta
     pemilik hanya cuplikan field anonim—jangan mereka-reka.
  5. Jangan mencoba memalsukan versi PWA lama dengan server dev. Jika build lama, cache/service
     worker, atau nomor versi saat kejadian tidak tersedia, nyatakan tidak bisa dibuktikan. Uji
     tambahan hanya boleh menjawab hipotesis yang belum tercakup; simpan log bukti yang dirujuk
     di `.design-audit/audit/2026-12-11/` dan hapus spec/temp `test-results/` sebelum selesai.
- **Bukti yang harus dikembalikan.** Tabel: sesi · murid lama → baru · tarif lama/baru · cost sebelum/sesudah ·
  costOverride · series · sudah ditagih? · hasil. Sertakan `file:line` untuk setiap klaim.
- **Berhenti bila.** Data tidak memuat sesi yang dimaksud, bukti sebelum koreksi tidak tersedia,
  atau penyebabnya tetap tidak terbukti. Jangan mengubah kode. Langkah/lokasi, cakupan seri,
  perangkat, keterangan nominal, status laporan/tagihan, dan persetujuan B sudah diklarifikasi;
  jangan menanyakannya lagi. Minta hanya bukti minimum yang masih kurang (versi PWA bila dapat
  dilihat atau cuplikan sesi anonim dari salinan), lalu catat batas kejujuran bila tidak tersedia.
- **Klarifikasi terbaru 2026-12-11:** pertanyaan dasar di atas sudah dijawab, jangan ditanyakan
  ulang. Pemilik membuka jadwal berulang Marcia dari Beranda, memilih murid Sofia pada dropdown,
  cakupan **"Sesi ini"**, lalu les dicatat biasa. Di rekap bulanan pemilik melihat selisih, menemukan
  beberapa sesi Sofia memakai biaya seperti tarif Marcia, mengoreksinya satu per satu, menerbitkan
  laporan, lalu tagihannya dibayar. Kejadian dilakukan lewat ikon PWA di HP; versi/cache PWA saat itu
  belum diketahui. Tarif tujuan terisi dan pemilik menyatakan tidak ada nominal manual.
- **Bukti baru, tetap bukan reproduksi insiden:** uji sementara lokal pada sesi tunggal, dua sesi
  dengan cakupan "Semua seri", dan seri dengan cakupan "Sesi ini" masing-masing lulus; uji terakhir
  membuktikan hanya baris target berubah ke snapshot Rp300.000/biaya Rp600.000, saudara seri tetap
  Rp200.000/biaya Rp400.000. Uji memakai Chromium server lokal, bukan PWA terpasang atau versi
  tersimpan pada HP pemilik. Semua spec sementara telah dihapus.
- **Batas data:** backup 2026-12-11 yang diberikan berada di luar workspace; hanya metadata yang
  diperiksa dan tidak diimpor. Jangan meminta kata sandi backup di chat. Jangan mengubah data asli.
  Jika ada bukti lanjutan, gunakan salinan/profil sekali pakai dan data sesi anonim saja: tarif
  sebelum/sesudah, `cost`, `costOverride`, `rateSnapshot`, serta keterkaitan laporan/tagihan.
- **Yang masih perlu dibuktikan:** versi/cache PWA saat kejadian dan field sesi/rekap yang
  menimbulkan selisih. Kode yang ditelusuri memperbarui snapshot saat murid diganti
  (`sessionRepo.ts:342-347`, `:957-965`), menghitung biaya saat sesi dicatat dari snapshot
  (`sessionRepo.ts:225-236`), dan menjumlahkan biaya sesi untuk laporan (`paymentRepo.ts:426-428`).
  Jangan menyebut 45-A selesai atau mengubah kode sebelum penyebab aktual terbukti.
- Pemilik mengingat versi saat itu hanya sebagai versi lama, **bukan versi Desember**; nomor
  pastinya tidak diketahui. Ini belum cukup untuk menyimpulkan versi lama penyebabnya: v1.118.0
  sudah dirilis 2026-11-08 dengan perbaikan hitung ulang biaya transfer, termasuk `null` sebagai
  otomatis (`docs/RIWAYAT-RILIS.md`, entri v1.118.0). `vite.config.ts:22` saat ini memakai
  `registerType: "prompt"` dan `usePwaUpdate.ts:79` memasang pembaruan saat tutor memanggil aksi
  pasang; versi PWA tertunda adalah hipotesis, bukan temuan terkonfirmasi.

#### 45-B — Perbaiki hanya setelah bentuknya diputuskan pemilik

Dua bentuk, dan **keduanya mengubah perilaku**; pilih satu atas keputusan pemilik:

- **A. Tetap "pindah pemilik" (D20), perbaiki fallback.** Bila murid tujuan tidak punya
  `hourlyRate`, jangan diam-diam memakai tarif murid lama; tampilkan alasan dan blokir simpan
  (atau pakai 0 dengan peringatan). Kecil, tetapi tidak memenuhi permintaan "batalkan sesi lama".
- **B. Usul pemilik: batalkan baris lama, lalu buat jadwal baru.** Sesi terjadwal lama **dihapus**
  (D21: tidak masuk database, hanya satu jejak audit), lalu dibuat sesi `SCHEDULED` baru untuk murid
  baru dengan tarifnya. Berlaku hanya untuk sesi **terjadwal**; sesi yang sudah `DONE`/masuk laporan
  **ditolak**. Perlu keputusan: apa yang terjadi pada seri (hanya baris ini atau seluruh seri),
  apakah tanggal/jam/durasi dipertahankan, dan apakah tombolnya tetap bernama "Simpan perubahan".
- **Jangan** mengerjakan B sebelum pemilik mengonfirmasi konsekuensinya (menghapus baris, D20
  berubah, tagihan/riwayat). Setelah diputuskan: tulis tes merah dulu, lalu perbaiki, lalu jalankan
  `e2e/session-transfer-pricing.spec.ts` + suite + `build` sekali.
- **Keputusan terbaru 2026-12-11:** pemilik sudah menyetujui bentuk B untuk perpindahan mendatang
  saja: hanya baris ini, pertahankan tanggal/jam/durasi, label "Batalkan dan buat jadwal baru", dan
  memahami penghapusan baris lama serta dampak D20/laporan/tagihan. Ini bukan izin mengubah sesi
  historis yang sudah masuk laporan dan dibayar. B tetap **terblokir sampai sebab 45-A terbukti**;
  tidak ada perubahan kode yang dibuat.

#### 45-C — Lima pekerjaan baru dari catatan P5 (jangan dicampur dengan 45-B)

Semuanya sudah dicatat di `PEKERJAAN.md` §4 (baris 2026-12-11). Urutan yang disarankan:

1. **Katalog Science kelas 7 — katalog awal sudah dipasang.** Pemilik memilih Cambridge Lower
   Secondary Science (0893), bukan IGCSE, dan menyetujui pilihan kurikulum baru. Enam strand awal
   bersumber dari [halaman resmi Cambridge](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-lower-secondary/curriculum/science/).
   Halaman itu tidak memuat learning objectives khusus Stage 7; jangan menyebut katalog ini lengkap.
   Combined Science IGCSE (0653) tetap tercatat kosong di `C3`. Jika pemilik mengirim kerangka
   Stage 7 lengkap, lanjutkan pemetaan berdasarkan dokumen itu.
2. **Indikator/mood/situasi — selesai 2026-12-11, D26, rilis v1.123.0.** Enam indikator depan
   dikelompokkan empat positif lalu dua perhatian; **Cemas** dan **Frustrasi** ditambahkan ke mood;
   situasi bertambah **Telat**, **Pulang lebih awal**, **Ada kegiatan sekolah**, dan
   **Ada acara dengan teman**. Keputusan pemilik: telat dan pulang lebih awal hanya konteks. Field
   `late` lama tetap dipertahankan, tetapi tidak lagi membentuk skor baru; snapshot skor tersimpan
   tetap dipakai kecuali tutor mengubah input skor secara eksplisit.
3. **Model skor — selesai D27–D28.** Skor keterlibatan 1–10 kini memakai indikator langsung saja;
   pemahaman ditampilkan memakai label `responseTag` tanpa angka. Laporan dan dashboard tidak
   mencampur model, koreksi sesi baru mempertahankan penanda, dan data historis tidak di-backfill.
   Jangan mengulang pekerjaan ini tanpa temuan baru atau keputusan pemilik.
4. **Ringkasan AI dan gaya penulisan — selesai 2026-12-11 (D29).** Pemilik memilih satu gaya
   Rapikan, mengizinkan prediksi nilai yang dimasukkan tutor diulang persis sebagai fakta, dan
   membuka hanya prompt `draftShortNote()` di `src/lib/aiClient.ts`. Pemilih tiga gaya dihapus;
   konteks sesi dipakai tanpa membuat fakta, dan `engagementScore` angka tidak dikirim ke AI.
   Jangan memperluas izin ke prompt laporan, WA, atau fitur AI lain.

### 5. Gate dan rilis

1. **Dokumen saja:** `npm run check:docs` sekali.
2. **Tes saja:** `npx tsc -b` + `npm run test:sandbox` sekali.
3. **Kode yang menyentuh uang/data:** `npx tsc -b`, suite, dan `npm run build` masing-masing sekali di akhir.
4. **Tampilan:** jalankan spec Playwright yang menyentuh layar itu sekali; jangan seluruh suite berulang.
5. **Rilis hanya bila ada perubahan perilaku yang dikirim:** `package.json`, `src/lib/version.ts`,
   `docs/RIWAYAT-RILIS.md` — tiga berkas sekaligus, dan kepala `SERAH-TERIMA.md` diselaraskan pada
   putaran yang sama. **Jangan menaikkan versi hanya karena tes/dokumen berubah**, dan jangan
   menaikkan untuk perubahan yang sudah ada di v1.121.0.
6. Push hanya setelah gate hijau. Jangan mengaktifkan CI. Jangan `git add -A`.

### 6. Batas kejujuran yang harus dipertahankan

- Butir 45 **belum selesai**; jangan mencentangnya atau menyebutnya diperbaiki sebelum penyebabnya
  terbukti dan perbaikannya diuji.
- Tujuh butir P5 yang LULUS **tidak diuji ulang** dan tidak dibuka lagi tanpa alasan baru.
- P6 sudah membuktikan klik/reload PIN dan pemilih bulan **di Chromium headless**, bukan di
  perangkat pemilik; tampilannya tetap belum dinilai mata.
- Perilaku perangkat (PWA, lockout PIN, foto besar, ekspor JPG/PDF) tidak dapat dibuktikan mesin.
- Angka data besar v1.121.0 diukur pada **fake-indexeddb**, bukan perangkat; jangan menyebutnya
  performa perangkat.
- Uji data asli hanya sah pada salinan; berkas pemilik tidak boleh diubah.
- Bila gate gagal karena lingkungan (biner Playwright, spawn EPERM, port), perbaiki lingkungannya
  dulu dan catat; jangan menyebut aplikasi rusak.

## Salinan selesai
