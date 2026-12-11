# PROMPT-SESI-BERIKUTNYA — P5 terisi: butir 45 GAGAL + lima permintaan pemilik

> **Ini satu-satunya berkas prompt proyek ini.** Setiap prompt baru mengganti isi berkas ini.
> Dilarang membuat `PROMPT-*.md` baru di folder mana pun, termasuk `docs/arsip/` (`ATURAN-AI.md` §9 P1).
> **Bukan daftar pekerjaan.** Daftar tetap `PEKERJAAN.md`; kalau isi di sini bertentangan dengan
> `ATURAN-AI.md` atau `PEKERJAAN.md`, dua berkas itu yang menang.

> **Sekilas.** Jenis: prompt kerja lanjutan. Status: berlaku sesudah putaran **2026-12-11** yang
> menutup **P6** dan menerima **isian P5 pemilik**. Versi rilis tetap dibaca dari `package.json`
> (jangan mengutip angka dari dokumen). Putaran P5 **tidak** menaikkan versi karena tidak ada
> perubahan perilaku yang dikirim. Untuk siapa: AI pengawas yang memimpin, dengan subagen sebagai
> pelaksana.

---

## Salinan mulai di sini

Anda adalah **pengawas** untuk aplikasi **Les Ko Lui** (jurnal les privat, PWA lokal-first,
IndexedDB lewat Dexie, tanpa server data). Aplikasi sudah dipakai dengan data murid sungguhan.

Putaran 2026-12-11 sudah **mengirim v1.121.0**, menutup **P6**, dan menerima **isian P5 pemilik**:
**tujuh butir LULUS dicentang** (1 · 2 · 3 · 7 · 8 · 9 · 42) dan **butir 45 GAGAL**. Catatan pemilik
pada butir 2 · 7 · 8 · 9 · 42 bukan kelulusan yang perlu diuji ulang, melainkan **lima pekerjaan
baru** yang sudah dicatat di `PEKERJAAN.md` §4. Jangan mengerjakan ulang butir yang sudah LULUS.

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
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt di `src/lib/aiClient.ts` — kecuali dibuka D12/D19 atau keputusan baru. |
| Larangan lain | menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts`, mengubah enam langkah wizard, mode gelap, CI. |
| Reset total | butir 39 dilewati pemilik (D14). Jangan dijalankan. |
| Data pemilik | `leskolui-backup-2026-12-10.jles` hanya untuk dibaca/diimpor ke **profil sekali pakai**. Jangan memindahkan, menimpa, atau mengompres ulang. |
| Bukti P5/P6 | `.design-audit/audit/2026-12-11/` (panduan-cek-manual.html · Playwright-P6.txt · playwright-p5-45.txt · check-docs-p6.txt). Boleh dibaca; hapus hanya sesudah rilis berikutnya dan tidak lagi dirujuk (`ATURAN-AI.md` §9 P3). |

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
- **Langkah persis.** (a) Baca `src/db/repos/sessionRepo.ts:271-365` (jalur `updateSession`) dan
  `:927-979` (`updateSeriesSessions`), `src/screens/home/manageSessionForm.ts:128-146`, dan
  `src/screens/home/ManageSessionSheet.tsx:186-289`. (b) Jalankan
  `npx playwright test e2e/session-transfer-pricing.spec.ts --project=chromium` sekali: pada
  2026-12-11 hasilnya **4 lulus / 0 gagal**, jadi jalur bawaan sudah bekerja. (c) Impor
  `leskolui-backup-2026-12-10.jles` ke **profil sekali pakai** (bukan profil pemilik), lalu periksa
  sesi yang dipindah: `hourlyRate` murid tujuan, `cost`/`costOverride`/`rateSnapshot` sesi,
  `seriesId`, dan apakah sesi sudah tercakup `reports`/`payments`. (d) Simulasikan temuan itu di
  uji sementara (boleh di `src/__tests__/` lalu dihapus) dan kembalikan tabel bukti.
- **Bukti yang harus dikembalikan.** Tabel: sesi · murid lama → baru · tarif lama/baru · cost sebelum/sesudah ·
  costOverride · series · sudah ditagih? · hasil. Sertakan `file:line` untuk setiap klaim.
- **Berhenti bila.** Data tidak memuat sesi yang dimaksud, atau penyebabnya tetap tidak terbukti.
  Jangan mengubah kode; minta reproduksi minimal kepada pemilik (layar mana, sesi mana, apakah
  punya nominal manual, apakah sudah masuk tagihan) dan catat sebagai batas kejujuran.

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

#### 45-C — Lima pekerjaan baru dari catatan P5 (jangan dicampur dengan 45-B)

Semuanya sudah dicatat di `PEKERJAAN.md` §4 (baris 2026-12-11). Urutan yang disarankan:

1. **Katalog IGCSE Science.** Periksa `C3` (Combined Science termasuk 16 pasangan Cambridge yang
   kosong) dan `src/__tests__/topicGapCount.test.ts`; tambah unit Science grade 7 yang benar-benar
   bersumber kerangka silabus. **Tidak** mengubah perilaku pengguna.
2. **Indikator/mood/situasi.** Susun daftar chip final untuk enam indikator, `MOODS`, dan
   `SITUASI_CHIPS`; tentukan apakah "telat"/"pulang lebih awal" masuk indikator skor atau konteks.
   Tunjukkan daftar itu kepada pemilik sebelum dipasang — menambah chip dapat menggeser skor.
3. **Model skor.** Usulkan rumus yang memisahkan **keterlibatan** dan **pemahaman materi**, beserta
   sumber datanya (tag respons/nilai) dan bentuk tampilannya di laporan bulanan per sesi. Jangan
   mengubah arti angka yang dilihat orang tua tanpa persetujuan.
4. **Ringkasan AI dan gaya penulisan.** Usulkan satu gaya bawaan (hapus pemilih Rapikan/Perluas/
   Ringkas), pastikan AI tidak memprediksi skor, dan ringkasan sesi memakai seluruh konteks sebagai
   bahan laporan. Prompt `aiClient.ts` masih terlarang; minta keputusan baru yang menyebut bagian
   prompt yang dibuka sebelum menyuntingnya.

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
