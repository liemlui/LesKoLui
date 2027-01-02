# PROMPT — sesi berikutnya: lanjutkan audit 2027-01-02 tanpa mengulang yang sudah selesai

Untuk: agen AI sesi berikutnya. Berkas prompt proyek hanya ini; isinya diganti, bukan ditambah. Bila bertentangan, `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.

## 0. Keadaan yang diserahkan (potret 2027-01-02)

- Versi **v1.141.0** (rilis 2027-01-03), skema Dexie **v16**. Suite terakhir **154 berkas / 2.044 tes lulus**; build, `tsc -b`, `eslint .`, dan `check:docs` hijau (lihat `.design-audit/audit/2027-01-02/wave-gate-full.log` dan `wave-docs.log`).
- Audit menyeluruh 10 dimensi selesai. **Baca lebih dulu:** `docs/kerja/AUDIT-MENYELURUH-2027-01-02.md` (temuan A–J, bukti, keputusan, rencana gelombang), `docs/kerja/ATURAN-AI.md` (§1, §3, §4, §7, §8, §9), `docs/kerja/PEKERJAAN.md` §4–§5, `docs/kerja/SERAH-TERIMA.md` §4.39 dan kepala berkas.
- Jangan mengulang pekerjaan yang sudah selesai dan jangan membuka kembali keputusan pemilik 2027-01-02 yang sudah dijalankan:
  - pemulihan titik waktu **menolak** menimpa invoice PAID (kecuali identik);
  - perbaikan aksesibilitas: kontras placeholder/sumbu grafik/label Rincian Les/changelog, fokus input, tombol aksi utama 44 px, bilah simpan Pengaturan di atas nav;
  - draf Catat Sesi terbaru ditawarkan lintas murid di `/capture`; Pengaturan meminta Simpan/Buang/Batal saat pindah layar;
  - `costOverride: 0` = otomatis (D20); ringkasan hapus murid menghitung semua sesi/follow-up (D23); teks mati K9 dibersihkan; klik ganda Simpan murid ditolak.
- E2E: 6 tes fokus baru lulus di chromium + mobile (12 eksekusi); `e2e:uiux` 72 lulus (36 chromium + 36 mobile). **`npm run e2e` dan `e2e:pwa` penuh belum dijalankan** untuk keadaan sesudah perubahan; jangan mengutip "e2e hijau" tanpa menjalankannya.

## 1. Tugas utama sesi berikutnya

Kerjakan sisa yang tidak membutuhkan keputusan pemilik, satu gelombang sampai tuntas, dengan goal + todos wajib (ATURAN-AI §1.1) dan penjaga yang terbukti bisa gagal:

1. **Gelombang 4 — arsitektur/duplikasi (perilaku tetap).** Satu sumber aturan `session_count` (3 salinan: `reportRepo.ts`, `reportAvailability.ts`, `MonthlyReport.tsx`); pindahkan `barisPerbandingan`/hook dari `lib` ke lapisan yang benar bila aman; hapus ekspor mati yang terverifikasi; pesan galat Inggris yang terjangkau UI; `A-02` `deadlineInfo()` UTC→WIB (perilaku label; bila dianggap perubahan perilaku, tanyakan dulu). Jangan mengubah perilaku tersembunyi; tes fokus + tsc.
2. **Gelombang 5 — performa/PWA (ukur dulu).** `H-01` CHANGELOG di entry, `H-02` Dexie di entry dari `PinResetInvite`, `H-03` precache 4,42 MB/font, `H-04` N+1 tagihan batal, `H-05` query Beranda. Yang menyentuh `vite.config.ts` atau menambah pustaka **butuh izin pemilik** (ATURAN-AI §3). Jangan optimasi tanpa pengukuran sebelum/sesudah; jangan ubah skema.
3. **Gelombang 6 — sisa aksesibilitas & teks.** `D-06` enam dialog tanpa Escape/focus trap/restore fokus (belum diizinkan — tanyakan); `D-08` teks 10–11 px di luar pengecualian sumbu; `D-09` token/dua EmptyState; `D-10` safe-area (perlu perangkat). `D-06`/`D-08` mengubah perilaku/tampilan → minta keputusan pemilik lebih dulu, jangan patch sepihak.
4. **Temuan minor lain** ada di laporan §3 dan `PEKERJAAN.md` §4: `B-03` (autosave gagal → sesi gagal dengan pesan "Draf berubah" menyesatkan), `B-04` (race `updateSession` vs finalisasi), `B-05` (restore menghapus draf tanpa peringatan), `E-04` (`?scheduleId=` basi), `E-05` (tombol kembali Android), `F-01`/`F-02`/`F-03`, `H-08` timeout Drive, `J-02`/`J-03`/`J-04`/`J-06`, `G-07`/`G-08`/`G-09`, `I-06`/`I-07`.

## 2. Keputusan yang masih menunggu pemilik (jangan diputus sendiri)

- **CI (K29, 2027-01-03):** sudah diputuskan pemilik: **CI tetap aktif** dan izin 2026-12-29 (CI, penjaga build, `vite.config.ts` precache/ikon) dicatat di `ATURAN-AI` §4.18. Jangan mengubah workflow/status CI atau `vite.config.ts` di luar perawatan rutin tanpa keputusan baru. Tagihan GitHub pemilik perlu dibereskan agar run tidak gagal.
- **`Q-F2` kata sandi backup:** Generate 6 kata dari 30 (±29 bit), minimum 8 karakter. Rekomendasi B (8–10 kata / minimum lebih tinggi; sandi lama tetap bisa dibuka); default A (tidak berubah).
- **`Q-B5` restore & draf:** restore membersihkan `captureDrafts` tanpa peringatan/pre-restore. Rekomendasi A (tambah peringatan); B (sertakan di pre-restore).
- **`Q-E5` tombol kembali Android pada modal:** rekomendasi A (kembali menutup modal dulu); default B.
- **`Q-D6` enam dialog:** rekomendasi A (migrasi ke `Sheet`/`Modal`); default B.
- **`Q-D8` skala tipografi <12 px:** rekomendasi C sekarang (hanya perbaiki <12 px), B kemudian (ubah kontrak ke 12/14/16/18/24); default C.
- **`Q-H3` precache font:** butuh izin `vite.config.ts`; rekomendasi A (subset latin/globIgnores) dengan uji nama beraksara non-Latin offline.

Bila pemilik tidak menjawab, kerjakan bagian yang tidak bergantung jawaban dan catat default di laporan; jangan memblokir seluruh pekerjaan.

## 3. Batas keras yang tetap berlaku

- Berkas terlarang §3 tidak boleh disentuh tanpa keputusan pemilik baru: `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts` (kecuali D26–D28), `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt di `src/lib/aiClient.ts`, `playwright.config.ts`/`vite.config.ts` (kecuali yang dibuka D10).
- Dilarang tanpa keputusan: menambah pustaka; mengubah skema Dexie (tetap v16) atau data asli; menghapus data; mengubah arti nominal/tagihan; menghidupkan mode gelap; mengubah jumlah langkah wizard enam; menghidupkan CI; aksi dashboard Vercel/Google Cloud; push/deploy.
- Jangan memakai data asli/rahasia; jangan menampilkan API key/token/PIN; jangan reset total; jangan memulihkan backup asli. PIN = gerbang tampilan, bukan enkripsi DB.
- Jangan `git add -A`/`git add .`; jangan `--amend`/force-push; jangan mengubah riwayat. Periksa `git status -sb` dan `git log -1` dulu; ada proses lain yang bisa menulis repo. Jangan merantai gate + commit.
- Baris akhir LF; jangan menyunting UTF-8 lewat `Get-Content`/`Set-Content`; gunakan `[IO.File]::WriteAllText` dengan `UTF8Encoding($false)` dan baca ulang. Berkas `.ps1`/`.mjs` sementara ditaruh di `.design-audit/audit/<tanggal>/`, bukan akar repo.
- Satu berkas prompt: hanya berkas ini. Jangan membuat `PROMPT-*.md` baru. Jangan menghapus dokumen; pindahkan ke arsip sesuai §2/§9. Jangan menaikkan versi untuk perubahan yang sudah ada di versi sebelumnya.

## 4. Gate & lingkungan

Jalankan dari `les-ko-lui/`; untuk suite/build pakai shim di proses PowerShell yang sama:

```powershell
$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
npm run test:sandbox
npm run build
npx tsc -b
npx eslint .
npm run check:docs
```

- Gate perubahan kode yang menyentuh uang/data/>3 layar: tsc + suite + build. Perubahan tampilan: Playwright sekali per tugas besar (butuh izin sandbox penuh; jangan jalankan dev server kedua; server uji resmi `npx vite --port 5174 --strictPort`).
- Setiap perbaikan bug nyata: tes/penjaga yang terbukti gagal tanpa perbaikan (uji mutasi; assertion, bukan crash). Lihat `.design-audit/audit/2027-01-02/mutation-guard.log` untuk contoh mutasi yang sudah dilakukan.
- Sisa eksekusi wajib dihapus sebelum menutup tugas; bukti yang masih dirujuk laporan boleh tinggal di `.design-audit/audit/<tanggal>/` sampai rilis berikutnya.
- Goal + todos wajib dibuat sebelum menyentuh berkas; tutup goal + todos sebelum laporan akhir. Bila alat tidak tersedia, tulis sebagai batas kejujuran.
- Laporkan dengan bentuk ATURAN-AI §8: (1) apa yang berubah; (2) perintah + hasilnya; (3) yang belum; (4) keputusan sendiri + satu baris alasan. Jangan menyalin log panjang.

## 5. Definisi selesai sesi berikutnya

- Gelombang yang diambil selesai atau tertahan dengan alasan concret; sisa yang belum dikerjakan tercatat di `PEKERJAAN.md` §4 dengan tanggal + sumber.
- Setiap perbaikan punya penjaga yang terbukti gagal tanpa perbaikan; gate relevan hijau dan dicatat dengan tanggal/commit.
- Dokumen (PEKERJAAN/SERAH-TERIMA/bila perlu ATURAN-AI) diperbarui pada putaran yang sama; `npm run check:docs` 0 pelanggaran.
- Tidak ada rahasia/data asli/berkas terlarang yang dilanggar; tidak ada sisa eksekusi di akar repo/docs.
- Laporan akhir ke pemilik mengikuti §8 dan menyebut apa yang sengaja tidak disentuh.
