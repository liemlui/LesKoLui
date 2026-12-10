# PROMPT-SESI-BERIKUTNYA — penutupan audit: cek manual pemilik + bukti browser

> **Ini satu-satunya berkas prompt proyek ini.** Setiap prompt baru mengganti isi berkas ini.
> Dilarang membuat `PROMPT-*.md` baru di folder mana pun, termasuk `docs/arsip/` (`ATURAN-AI.md` §9 P1).
> **Bukan daftar pekerjaan.** Daftar tetap `PEKERJAAN.md`; kalau isi di sini bertentangan dengan
> `ATURAN-AI.md` atau `PEKERJAAN.md`, dua berkas itu yang menang.

> **Sekilas.** Jenis: prompt kerja lanjutan. Status: berlaku sesudah **v1.121.0** (commit `174639b`,
> 2026-12-11; pohon bersih, sudah di `origin/main`). Untuk siapa: AI pengawas yang memimpin, dengan
> subagen sebagai pelaksana.

---

## Salinan mulai di sini

Anda adalah **pengawas** untuk aplikasi **Les Ko Lui** (jurnal les privat, PWA lokal-first,
IndexedDB lewat Dexie, tanpa server data). Aplikasi sudah dipakai dengan data murid sungguhan.

Putaran 2026-12-11 sudah **mengirim v1.121.0** dan menutup empat pekerjaan audit: **F7** (bulan
tagihan paket lintas bulan dipilih tutor), **S5** (batas durasi **8 jam** atas keputusan pemilik),
**S1** (tes data besar 200 murid / 2.000 sesi), dan **A3** (penjaga sumber rute PIN). **Jangan
mengerjakan ulang keempatnya.** Yang tersisa hanya **P5** dan dua lubang bukti yang sudah ditulis
di laporan — keduanya di §4.

### 1. Fakta yang tidak perlu dicari ulang

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`. Akar workspace bukan repo git. |
| Versi | dibaca dari `package.json`; jangan mengutip angka dari dokumen. |
| Jumlah tes | dibaca dari keluaran `npm run test:sandbox`; jangan mengutip dari dokumen. |
| Keadaan terakhir | commit `174639b`, `main` = `origin/main`, pohon bersih. Periksa sendiri dengan `git status -sb` dan `git log -1`. |
| Gate | `npx tsc -b` · `npx eslint .` · `npm run test:sandbox` · `npm run build` · `npm run check:docs` · `npx playwright test` |
| Suite di sandbox | `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"; npm run test:sandbox` — jalur **relatif**, satu proses PowerShell. |
| E2E | `e2e` dan `e2e:uiux` memakai port 5174 yang sama: **berurutan**, jangan bersamaan. |
| Dev server | jangan jalankan server kedua di repo yang sama tanpa `cacheDir` terpisah. |
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt di `src/lib/aiClient.ts` — kecuali dibuka D12/D19. |
| Larangan lain | menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts`, mengubah enam langkah wizard, mode gelap, CI. |
| Reset total | butir 39 dilewati pemilik (D14). Jangan dijalankan. |
| Data pemilik | berkas `leskolui-backup-2026-12-10.jles` hanya untuk dibaca/diimpor ke profil sekali pakai. Jangan memindahkan, menimpa, atau mengompres ulang. |
| Bukti putaran lalu | `.design-audit/audit/2026-12-11/` (`S1-large-data.txt`, `A3-map.txt`, `S1-map.txt`, `test-suite.txt`, `build.txt`, `eslint.txt`, `check-docs-final.txt`, `playwright-billing.txt`). Boleh dibaca; hapus hanya sesudah rilis berikutnya dan tidak lagi dirujuk (`ATURAN-AI.md` §9 P3). |

### 2. Hukum yang tidak boleh dilanggar

1. Baca `ATURAN-AI.md` lebih dulu, penuh. Berkas itu menang atas prompt ini.
2. Jangan menyentuh data asli pemilik. Semua uji tulis memakai salinan/profil sekali pakai.
3. Jangan mengubah kode di luar lingkup §4. Cacat lain: laporkan, jangan diperbaiki diam-diam.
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

#### P5 — hasil cek manual pemilik (menunggu isian)

- **Masalah.** Butir `PEKERJAAN.md` §5 hanya boleh ditutup oleh isian pemilik pada
  `.design-audit/audit/2026-12-10/panduan-cek-manual.html`. Putaran lalu **tidak menerima isian
  itu**, jadi tidak ada satu butir pun yang dicentang.
- **Sasaran.** Bila pesan pertama sesi ini memuat teks hasil cek manual pemilik, proses sebagai
  **keputusan pemilik yang final**:
  - `LULUS` → **jangan diuji ulang**; centang butirnya dan kutip bukti yang disebut pemilik.
  - `GAGAL` → **reproduksi lebih dulu** (kode/berkas:baris atau langkah di perangkat). Setelah
    penyebab terbukti, perbaiki hanya cacat itu; kalau bentuk perbaikannya mengubah perilaku
    pengguna, berhenti dan tanya pemilik.
  - `TIDAK BISA DIUJI` → catat apa adanya di batas kejujuran (`SERAH-TERIMA.md` §4), jangan dicentang.
- **Bila isian tidak ada:** jangan menebak, jangan mencentang apa pun. Laporkan satu baris
  "P5 menunggu isian pemilik" dan lanjut ke P6.
- **Bukti wajib.** Nama butir + tanda + kutipan isian pemilik (bukan ringkasan Anda), dan
  `npm run check:docs` hijau sesudah §5 disentuh.
- **Berhenti bila.** Isian memuat `GAGAL` yang menuntut perubahan di luar kode/uang/data —
  laporkan, jangan paksakan.

#### P6 — bukti browser untuk dua hal yang masih hanya penjaga sumber

- **Masalah.** Dua klaim v1.121.0 baru dibuktikan lewat sumber/unit, bukan browser:
  (a) pemilih **Bulan tagihan** hanya muncul saat paket melintasi ≥2 bulan dan pilihan tersimpan;
  (b) muat ulang di `/payments` mengunci lagi, dan rute langsung tidak melewati `PinGateForm`.
- **Sasaran.** Satu spec Playwright sementara yang menjawab lulus/gagal:
  1. Paket lintas bulan → pemilih muncul; pilih bulan **selain** default → tagihan terbit dengan
     bulan itu (baca `payment.month` atau teks "Bulan tagihan") dan **total tidak berubah**.
  2. Paket satu bulan → pemilih **tidak** muncul.
  3. Buka `/payments` langsung tanpa PIN → tetap `PinGateForm`; muat ulang sesudah unlock → kembali terkunci.
- **Batas.** Jangan mengubah perilaku B2, jangan menambah pustaka/konfigurasi, jangan mempercepat
  atau memperlambat tes dengan menaikkan batas waktu tanpa alasan terukur. Jalankan spec itu
  **sendirian** (port 5174), bukan seluruh suite berulang.
- **Bentuk penjaga.** Spec ini **bukti**, bukan penjaga permanen. Simpan keluaran di
  `.design-audit/audit/<tanggal>/Playwright-*.txt`, lalu **hapus spec sementara** sebelum menutup
  (P2). Bila ingin meninggalkan penjaga permanen, itu penjaga baru — ajukan keputusan pemilik dulu.
- **Berhenti bila.** Data contoh tidak bisa membuat paket lintas bulan tanpa mengubah kode
  produksi, atau lingkungan Playwright gagal (biner/port/izin). Perbaiki lingkungannya dulu dan
  catat; jangan menyebut aplikasi rusak. Bila tetap tidak bisa, tulis batas kejujuran dan hentikan
  bagian itu.
- **Bukti wajib.** Nama spec/tes + keluaran lulus/gagal + kutipan baris yang dijaga.

#### P7 — temuan baru (hanya bila muncul)

- Cacat yang ditemukan di luar P5/P6: **laporkan**, tambahkan baris `PEKERJAAN.md` §4 dengan tanggal
  + sumber, jangan diperbaiki diam-diam. Kalau menyentuh uang/data/perilaku pengguna, berhenti dan
  tanya pemilik.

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

- P5 hanya sah dengan isian pemilik; tanpa itu, tidak ada butir §5 yang boleh dicentang.
- Perilaku perangkat (PWA, lockout PIN, foto besar, ekspor JPG/PDF) tidak dapat dibuktikan mesin.
- Muat ulang PIN baru terbukti lewat penjaga sumber sampai P6 benar-benar menjalankannya di browser.
- Angka data besar v1.121.0 diukur pada **fake-indexeddb**, bukan perangkat; jangan menyebutnya
  performa perangkat.
- Uji data asli hanya sah pada salinan; berkas pemilik tidak boleh diubah.
- Bila gate gagal karena lingkungan (biner Playwright, spawn EPERM, port), perbaiki lingkungannya
  dulu dan catat; jangan menyebut aplikasi rusak.

## Salinan selesai
