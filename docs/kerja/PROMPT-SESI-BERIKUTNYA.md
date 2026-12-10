# PROMPT-SESI-BERIKUTNYA — pekerjaan sisa audit (data, uang, kestabilan)

> **Ini satu-satunya berkas prompt proyek ini.** Setiap prompt baru mengganti isi berkas ini.
> Dilarang membuat `PROMPT-*.md` baru di folder mana pun, termasuk `docs/arsip/` (`ATURAN-AI.md` §9 P1).
> **Bukan daftar pekerjaan.** Daftar tetap `PEKERJAAN.md`; kalau isi di sini bertentangan dengan
> `ATURAN-AI.md` atau `PEKERJAAN.md`, dua berkas itu yang menang.

> **Sekilas.** Jenis: prompt kerja lanjutan. Status: berlaku untuk putaran sesudah **v1.120.0**
> (2026-12-11). Untuk siapa: AI pengawas yang memimpin, dengan subagen sebagai pelaksana.

---

## Salinan mulai di sini

Anda adalah **pengawas** untuk aplikasi **Les Ko Lui** (jurnal les privat, PWA lokal-first,
IndexedDB lewat Dexie, tanpa server data). Aplikasi sudah dipakai dengan data murid sungguhan.

Putaran audit sebelumnya sudah menutup: pemulihan cadangan data asli, pembatalan sesi, pembatalan
masal, batas galat per layar, peringatan restore palsu, migrasi DB teruji, tanggal WIB, pengeluaran
yatim, nama berkas ekspor, dan perluasan penjaga uang. **Empat pekerjaan tersisa** ada di §4.

### 1. Fakta yang tidak perlu dicari ulang

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`. Akar workspace bukan repo git. |
| Versi | dibaca dari `package.json`; jangan mengutip angka dari dokumen. |
| Jumlah tes | dibaca dari keluaran `npm run test:sandbox`; jangan mengutip dari dokumen. |
| Gate | `npx tsc -b` · `npx eslint .` · `npm run test:sandbox` · `npm run build` · `npm run check:docs` · `npx playwright test` |
| Suite di sandbox | `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"; npm run test:sandbox` — jalur **relatif**, satu proses PowerShell. |
| E2E | `e2e` dan `e2e:uiux` memakai port 5174 yang sama: **berurutan**, jangan bersamaan. |
| Dev server | jangan jalankan server kedua di repo yang sama tanpa `cacheDir` terpisah. |
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt di `src/lib/aiClient.ts` — kecuali dibuka D12/D19. |
| Larangan lain | menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts`, mengubah enam langkah wizard, mode gelap, CI. |
| Reset total | butir 39 dilewati pemilik (D14). Jangan dijalankan. |
| Data pemilik | berkas `leskolui-backup-2026-12-10.jles` hanya untuk dibaca/diimpor ke profil sekali pakai. Jangan memindahkan, menimpa, atau mengompres ulang. |

### 2. Hukum yang tidak boleh dilanggar

1. Baca `ATURAN-AI.md` lebih dulu, penuh. Berkas itu menang atas prompt ini.
2. Jangan menyentuh data asli pemilik. Semua uji tulis memakai salinan/profil sekali pakai.
3. Jangan mengubah kode di luar lingkup §4. Cacat lain: laporkan, jangan diperbaiki diam-diam.
4. Jangan menghapus atau menyingkat dokumen. Tambahkan ke `PEKERJAAN.md` §4 dengan tanggal + sumber.
5. Jangan menomori ulang bagian dokumen.
6. Jangan `git add -A`. Periksa `git status -sb` dan `git log -1` sebelum menyimpulkan.
7. Jangan memakai `Set-Content`. Tulis UTF-8 tanpa BOM, akhir baris LF.
8. Jangan menambah penjaga/pustaka/konfigurasi tanpa keputusan pemilik.
9. Jangan mengklaim sudah menjalankan sesuatu yang tidak dijalankan. "Tidak bisa dibuktikan" sah.
10. Sebelum menutup tugas: hapus `test-results/`, skrip sekali pakai, dan artefak sementara
    (`ATURAN-AI.md` §9 P2). Bukti yang masih dirujuk laporan boleh tinggal di
    `.design-audit/audit/<tanggal>/` sampai rilis berikutnya (P3).

### 3. Cara memakai subagen (diizinkan, dan diharapkan)

Pekerjaan rendah **didelegasikan**; keputusan dan verifikasi tetap pada Anda.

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

Urutannya mengikat. Selesaikan satu sampai gate-nya hijau sebelum pindah ke berikutnya.

#### P1 — F7: tutor memilih bulan untuk tagihan paket yang melintasi dua bulan

- **Masalah.** `paymentRepo.ts` menetapkan `month = periodEnd.slice(0, 7)` saat membuat tagihan paket,
  dan layar menulis "Lintas bulan — tidak dipengaruhi pilihan Bulan Keuangan". Keputusan **D2**
  meminta tutor yang menentukan bulannya.
- **Sasaran.** Saat batch sesi paket mencakup dua bulan (atau lebih), tutor dapat memilih bulan
  penagihan; pilihan tersimpan di `payment.month` dan terlihat kembali saat tagihan dibuka.
  Bila semua sesi satu bulan, perilaku lama tidak berubah (tanpa pilihan tambahan).
- **Batas.** Jangan mengubah nominal, tarif, atau `sessionCost`. Jangan menyentuh `src/db/db.ts`.
  Bila bulan pilihan membuat tagihan bertabrakan dengan tagihan lain untuk murid+bulan yang sama,
  tolak dengan pesan jelas — jangan menimpa.
- **Bukti wajib.** Tes unit: pilih bulan berbeda dari `periodEnd` → `payment.month` tersimpan,
  total tidak berubah; kasus satu bulan tidak memunculkan pilihan. E2E opsional bila murah.
- **Berhenti bila.** Bentuk UI menuntut keputusan pemilik (mis. memilih bulan di tengah wizard);
  laporkan pilihan desain dan tanya.

#### P2 — S5: batas atas durasi sesi

- **Masalah.** `MIN_DURATION` ada, batas atas tidak. Durasi panjang yang salah ketik tersimpan.
- **Sasaran.** Batas atas eksplisit (usul: **12 jam**) ditolak dengan pesan yang menyebut batasnya,
  di jalur buat, ubah, dan seri.
- **Syarat.** Ini mengubah perilaku pengguna: **ajukan angkanya ke pemilik lebih dulu** dan tunggu
  jawaban. Sesudah disetujui, jangan menaikkan batas diam-diam di kemudian hari.
- **Bukti wajib.** Tes unit untuk 12 (lolos) dan 12,5/24 (ditolak) + pesan galat.

#### P3 — S1: uji data besar

- **Masalah.** Tidak ada bukti untuk kondisi 200 murid / 2.000 sesi; hanya Beranda kosong yang diuji.
- **Sasaran.** Satu tes yang mengisi DB dengan 200 murid dan 2.000 sesi (sebagian laporan/tagihan),
  lalu menjalankan query utama (jadwal mendatang, daftar murid, ringkasan keuangan, riwayat sesi
  satu murid) dengan batas waktu yang longgar dan **tanpa** memuat UI.
- **Batas.** Jangan mengubah kode produksi untuk "optimasi" tanpa reproduksi lambat yang terukur.
  Bila ada query yang benar-benar lambat, catat angka dan laporkan.
- **Bukti wajib.** Nama tes + angka durasi tiap query di keluaran; batas yang dipakai harus tertulis.

#### P4 — A3: bukti rute PIN tidak bisa dilewati

- **Masalah.** Status kunci uang hanya di memori modul (baik), tetapi tidak ada tes yang membuktikan
  rute langsung, tombol kembali, dan muat ulang tidak membukanya.
- **Sasaran.** Penjaga sumber/unit: rute uang mana pun wajib melewati `useMoneyVisible`/`PinGateForm`;
  tidak ada `sessionStorage`/`localStorage` yang menyimpan status terbuka; muat ulang mengunci.
- **Batas.** Jangan mengubah perilaku B2 (sekali dibuka berlaku selama aplikasi terbuka).
- **Bukti wajib.** Nama tes + kutipan baris yang dijaga.

#### P5 — hasil cek manual pemilik

- Pemilik mengisi `.design-audit/audit/2026-12-10/panduan-cek-manual.html`; hasilnya berupa teks
  prompt. Perlakukan isian itu sebagai **keputusan pemilik**: `LULUS` tidak diuji ulang, `GAGAL`
  diperbaiki dengan reproduksi lebih dulu, `TIDAK BISA DIUJI` masuk batas kejujuran.
- Jangan mencentang butir `PEKERJAAN.md` §5 tanpa isian pemilik itu.

### 5. Gate dan rilis

1. Kode yang menyentuh uang/data: `npx tsc -b`, suite, dan `npm run build` **sekali** di akhir.
2. Tampilan: jalankan spec Playwright yang menyentuh layar itu; jangan seluruh suite berulang.
3. `npm run check:docs` sekali sebelum menutup.
4. Rilis hanya bila ada perubahan yang dikirim: `package.json`, `src/lib/version.ts`,
   `docs/RIWAYAT-RILIS.md` — tiga berkas sekaligus. Jangan menaikkan versi untuk perubahan yang
   sudah ada di versi sebelumnya.
5. Push hanya setelah gate hijau. Jangan mengaktifkan CI.

### 6. Batas kejujuran yang harus dipertahankan

- Perilaku perangkat (PWA, lockout PIN, foto besar, ekspor JPG/PDF) tidak dapat dibuktikan mesin.
- Uji data asli hanya sah pada salinan; berkas pemilik tidak boleh diubah.
- Bila gate gagal karena lingkungan (biner Playwright, spawn EPERM, port), perbaiki lingkungannya
  dulu dan catat; jangan menyebut aplikasi rusak.

## Salinan selesai
