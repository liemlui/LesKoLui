# PROMPT - Cek tugas berikutnya dan mulai kerjakan

> **Satu-satunya berkas prompt proyek ini.** Isi berkas ini diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada pertentangan,
> `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.
>
> **Untuk:** model penalaran kuat. **Sifat:** inventaris sisa pekerjaan, pilih satu tugas agen yang
> aman, lalu kerjakan sampai tuntas. **Tanggal acuan:** 2026-12-15 **Versi berjalan:** 1.129.0
> **Skema:** Dexie v16.

---

## 1. Mandat

Rencana cockpit **A-E sudah selesai dan dirilis sebagai v1.129.0**. Jangan mengulang A-E,
Gelombang 3, atau rilis v1.127.0-v1.128.0. Yang diminta pada sesi ini:

1. **Cek keadaan repo** dan pastikan tidak ada pekerjaan lain yang sedang berjalan di working tree.
2. **Inventaris sisa pekerjaan** dari `PEKERJAAN.md` bagian 4 dan 5 serta `SERAH-TERIMA.md` bagian 5,
   lalu kelompokkan menjadi:
   - **(A) boleh dikerjakan agen sekarang** tanpa keputusan pemilik baru;
   - **(B) butuh keputusan pemilik** (uang, perilaku pengguna, hapus data, atau membuka berkas terlarang);
   - **(C) hanya pemilik** yang bisa membuktikan (mata di HP, data asli, kata sandi arsip).
3. **Pilih satu tugas dari kelompok (A)** yang paling jelas alasannya dan tidak menambah fitur di luar
   daftar, lalu **kerjakan sampai tuntas** dengan bukti tes/gate.
4. Kalau **tidak ada** tugas kelompok (A) yang aman dan terukur, **jangan mengarang pekerjaan**:
   laporkan daftar (B)/(C) dan berhenti.

**Keluaran:** satu laporan akhir berisi inventaris sisa, tugas yang dipilih beserta alasan, perubahan,
gate, bukti, keputusan yang diambil sendiri, dan batas kejujuran.

---

## 2. Fakta yang mengikat

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`; akar workspace bukan repo git |
| Stack | React + TypeScript + Vite, Dexie/IndexedDB **v16**, PWA, tanpa API data |
| Versi | `1.129.0` dibaca dari `package.json` |
| Rilis terakhir | commit `17ebf50` - `release: v1.129.0` |
| Commit fitur terakhir | `baa08b7` (D-E), `b01188d` (C) |
| Status cockpit | A-B (Pengaturan), C (Siklus laporan), D (Beranda), E (Ringkas murid) selesai |
| Sandbox | suite/build butuh `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"` dalam proses PowerShell yang sama, jalur relatif |
| Perintah gate | `npx tsc -b` - `npx eslint .` - `npm run test:sandbox` - `npm run build` - `npm run check:docs` |
| E2E | `npm run e2e` dan `npm run e2e:uiux` berbagi port 5174, berurutan, butuh izin sandbox penuh |
| Data asli | **tidak boleh dipakai** untuk pengujian; gunakan fixture sintetis/salinan |
| Kata sandi arsip | tidak tersedia; jangan menebak, menuliskan, atau memintanya |

**Sebelum menyentuh berkas apa pun:** baca `docs/kerja/ATURAN-AI.md` (terutama 4 keputusan final,
7 jebakan, 9 aturan prompt/sisa eksekusi), periksa `git status -sb` dan `git log -1`. Perlakukan
perubahan yang sudah ada sebagai pekerjaan sesi lain: jangan `reset`, `checkout`, atau menghapusnya.

---

## 3. Yang sudah selesai - jangan diulang

- **Rencana cockpit A-E** (`docs/kerja/RENCANA-COCKPIT.md`): semua item selesai dan sudah dirilis
  v1.129.0. Bukti terakhir: `npx tsc -b` lulus, `npx eslint .` lulus, suite **1.801 tes / 134 berkas**,
  `npm run build` lulus, `npm run check:docs` 0 pelanggaran, pengukuran Chromium Beranda 390x844.
  **Catatan batas:** Playwright penuh tidak dijalankan khusus untuk item cockpit, dan tampilan A-E
  belum dilihat pemilik di perangkat.
- **Gelombang 3 / K1-K7** (integritas tagihan, statusless, no-show, kunci uang audit, foto laporan final)
  selesai sebagai v1.127.0; **jangan mengubah keputusan K1-K7**.
- **Audit laporan 2026-12-13** menutup 1A/2A, 3B, 4A, 5B, 6, 7, 8B sebagai v1.126.0. Sisa temuannya
  yang masih terbuka dibahas di bagian 4 di bawah.
- **Rencana cockpit** sudah tidak punya item tersisa; jangan menambah item cockpit baru tanpa keputusan.

---

## 4. Inventaris sisa yang harus diperiksa ulang

Baris-baris ini adalah kandidat dari dokumen; **verifikasi dulu ke `PEKERJAAN.md` dan kode** karena
sebagian baris lama bisa sudah ditutup di baris lain.

**Kandidat (A) - bisa dikerjakan agen bila tidak menyentuh berkas terlarang:**

- Temuan audit laporan 2026-12-13: **F-M** (pesan sukses total 0), **F-G** (dua tab/duplikat lama),
  **F-D** (laporan susulan tanpa produsen), **F-I** (`confirmedAt`/audit finalisasi), **F-J** (cakupan
  `moneyGate`). **F-H** (aging `finance.ts`) menyentuh berkas terlarang sehingga butuh keputusan pemilik.
- **D8** - perbaiki penyebab kegagalan tes yang hanya muncul saat beban tinggi dengan membuat pemuatan
  data contoh berurutan.
- **G3-02 butir 2** - pemilih sub-layar Keuangan; ukur dulu dengan test tampilan sebelum mengubah.
- **Katalog topik Cambridge** - sisa 40 pasangan (IGCSE 16, O Level 11, AS/A Level 13) bila pemilik
  menghendaki penambahan data; cek dulu apakah masih relevan dan sumbernya bisa dipertanggungjawabkan.
- **D5** - verifikasi katalog IB ke panduan resmi; hanya boleh disebut terverifikasi bila benar-benar
  dicocokkan dengan sumber resmi.

**Butuh keputusan pemilik / tidak boleh dikerjakan tanpa izin baru:**

- **F-H** dan berkas terlarang lain di `ATURAN-AI.md` 3.
- Pemetaan ulang langkah kondisi sesi dan penyesuaian rumus skor (perilaku pengguna/uang).
- Perubahan skema (tetap v16), penambahan pustaka, perubahan `playwright.config.ts`/`vite.config.ts`,
  mode gelap, CI.
- Hal yang menyentuh nominal, tagihan, atau penghapusan data di luar keputusan yang sudah ada.

**Hanya pemilik:**

- Pemeriksaan mata di HP untuk cockpit A-E, butir manual yang belum dicentang, dan butir 45.
- Rekonsiliasi data asli (kata sandi arsip tidak tersedia; model tidak memintanya).
- WhatsApp nyata, PWA di HP, kamera, unduhan, cetak, kuota penyimpanan perangkat.

---

## 5. Langkah kerja yang diminta

1. **Cek awal:** `git status -sb`, `git log -1`, `node -p "require('./package.json').version"`.
   Baca `PEKERJAAN.md` 4-5 dan `SERAH-TERIMA.md` 5 untuk memastikan daftar sisa masih benar.
2. **Verifikasi ringan sebelum memilih tugas:** `npx tsc -b` dan `npm run check:docs` (jangan jalankan
   suite penuh tanpa alasan; angka di `.design-audit-suite.json` harus sesuai hasil run nyata).
3. **Pilih satu tugas kelompok (A)** dan tulis alasannya dalam satu kalimat. Bila tugas menyentuh berkas
   terlarang atau mengubah uang/perilaku/hapus data, pindahkan ke kelompok (B) dan pilih yang lain.
4. **Kerjakan tugas itu sampai tuntas:** mulai dari tes fokus, jangan menambah fitur di luar tugas,
   jangan menambah pustaka, jangan menaikkan skema, jangan mengubah keputusan final. Bila alat
   goal/todo DSH tersedia, buat goal dan todos sebelum menyentuh berkas dan tutup goal setelah selesai;
   bila tidak tersedia, tulis sebagai batas kejujuran.
5. **Gate akhir sekali di akhir** (dari `les-ko-lui/`):
   ```powershell
   $env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
   npx tsc -b
   npx eslint .
   npm run test:sandbox
   npm run build
   npm run check:docs
   ```
   Jalankan `npm run e2e` / `npm run e2e:uiux` hanya bila tersedia izin sandbox penuh dan relevan dengan
   tugas/permintaan pemilik; setelah `npm run e2e`, pulihkan gambar tangkapan layar yang ikut dilacak git.
6. **Perbarui dokumen** yang benar-benar terdampak (`PEKERJAAN.md` baris riwayat, `SERAH-TERIMA.md`,
   atau `.design-audit-suite.json` setelah suite nyata). Jangan menomori ulang bagian dokumen.
7. **Commit hanya bila diminta atau bila pola sesi memintanya:** tambahkan berkas satu per satu
   (jangan `git add -A`), lalu laporkan. Hapus sisa eksekusi di akar repo/`docs/` sebelum menutup tugas;
   bukti yang masih dirujuk boleh tinggal di `.design-audit/audit/<tanggal>/`.

---

## 6. Larangan

1. Jangan mengulang pekerjaan cockpit A-E atau rilis yang sudah ada; jangan menaikkan versi untuk
   perubahan yang sudah ada di versi sebelumnya.
2. Jangan mengubah keputusan final (B1-B4, D2, D6, D9, D11-D29, K1-K7, 1A/2A/3B/4A/5B/6/7/8B).
3. Jangan menyentuh `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`,
   `src/lib/invoicePresentation.ts` (kecuali D19), `src/lib/engagement.ts` (kecuali batas D26-D28),
   `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, `src/template/`, `STEP_META`,
   prompt `aiClient.ts` di luar D12/D19/D29.
4. Jangan menambah pustaka, mengubah `playwright.config.ts`/`playwright.uiux.config.ts`/`vite.config.ts`
   (kecuali D10), jumlah langkah wizard, mode gelap, atau CI.
5. Jangan memakai data asli atau kata sandi arsip; gunakan fixture sintetis.
6. Jangan memasang unique index atau menaikkan skema; skema tetap **v16**.
7. Jangan menulis "void"; tidak ada status itu.
8. Jangan `git add -A`, jangan reset total (D14), jangan membuat berkas `PROMPT-*.md` baru; prompt hanya
   di berkas ini.
9. Jangan menyalin log panjang ke laporan; tunjuk path berkas log.
10. Jangan mengklaim menjalankan sesuatu yang tidak dijalankan; tulis "belum terbukti".

---

## 7. Batas kejujuran yang wajib disebut

- Tampilan cockpit A-E dan perubahan baru belum tentu sudah dilihat pemilik di perangkat.
- Playwright membuktikan tampilan di peramban, bukan di HP pemilik.
- WhatsApp nyata, PWA di HP, kamera, unduhan, cetak, dan kuota penyimpanan perangkat di luar jangkauan mesin.
- Rekonsiliasi data asli tidak dijalankan; kata sandi arsip tidak tersedia.
- Snapshot lama tanpa rincian sesi hanya bisa diperiksa totalnya.
- `check:docs` membaca catatan rilis/artefak suite, bukan jumlah tes terkini; angka tes diambil dari
  keluaran `npm run test:sandbox`.
- PIN Keuangan adalah gerbang tampilan, bukan enkripsi database.
- Bila `create_goal`/`todo_write` tidak tersedia, sesi ini tidak punya jejak pelacakan goal/todo.

---

## 8. Format laporan akhir

1. **Inventaris sisa** - kelompok (A) agen / (B) butuh keputusan / (C) hanya pemilik.
2. **Tugas yang dipilih** - satu paragraf alasan dan lingkup.
3. **Apa yang berubah** - berkas dan perilaku.
4. **Gate** - perintah dan hasil ringkas (lulus/gagal, jumlah tes, versi).
5. **Yang belum terbukti** - daftar jujur.
6. **Keputusan yang diambil sendiri** - satu baris alasan tiap keputusan.
7. **Status** - selesai / menunggu keputusan pemilik / siap rilis.
