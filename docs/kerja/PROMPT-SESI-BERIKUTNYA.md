# PROMPT - Cek tugas berikutnya dan mulai kerjakan

> **Satu-satunya berkas prompt proyek ini.** Isi berkas ini diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada pertentangan,
> `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.
>
> **Untuk:** agen AI yang meneruskan pekerjaan. **Sifat:** inventaris sisa pekerjaan, pilih satu tugas
> agen yang aman, lalu kerjakan sampai tuntas. **Tanggal acuan:** 2026-12-15.
> **Versi berjalan:** 1.133.0. **Skema Dexie:** v16. **Rilis terakhir:** v1.133.0 (katalog IB + Lower Secondary Stage 7 lengkap, PK-113, D8, K15, backlog audit, e2e penuh; detail di `docs/RIWAYAT-RILIS.md`).

---

## 1. Mandat

1. **Cek keadaan repo** (`git status -sb`, `git log -1`, versi dari `package.json`) dan pastikan tidak ada pekerjaan lain yang sedang berjalan di working tree.
2. **Inventaris sisa pekerjaan** dari `PEKERJAAN.md` bagian 4 dan 5 serta `SERAH-TERIMA.md` bagian 5, lalu kelompokkan menjadi:
   - **(A) boleh dikerjakan agen sekarang** tanpa keputusan pemilik baru;
   - **(B) butuh keputusan pemilik** (uang, perilaku pengguna, hapus data, atau membuka berkas terlarang);
   - **(C) hanya pemilik** yang bisa membuktikan (mata di perangkat, data asli, kata sandi arsip).
3. **Pilih satu tugas dari kelompok (A)** yang paling jelas alasannya dan tidak menambah fitur di luar daftar, lalu **kerjakan sampai tuntas** dengan bukti tes/gate.
4. Kalau **tidak ada** tugas kelompok (A) yang aman dan terukur, **jangan mengarang pekerjaan**: laporkan daftar (B)/(C) dan berhenti.

**Keluaran:** satu laporan akhir berisi inventaris sisa, tugas yang dipilih beserta alasan, perubahan, gate, bukti, keputusan yang diambil sendiri, dan batas kejujuran.

---

## 2. Fakta yang mengikat

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`; akar workspace bukan repo git |
| Stack | React + TypeScript + Vite, Dexie/IndexedDB **v16**, PWA, tanpa API data |
| Versi | `1.132.0` dibaca dari `package.json` |
| Rilis terakhir | commit `224c152` — `release: v1.132.0 - Kondisi tiga blok, simulasi 45 lulus, katalog PNG dirapikan` |
| Keadaan kode | v1.132.0: K14 Opsi B terpasang di langkah Kondisi (tiga blok); simulasi 45 lulus; 57 PNG usang dihapus. Sebelumnya: PK-016–PK-019 selesai; cockpit PK-011–PK-015 selesai (v1.129.0); K8–K17 selesai (v1.130.0); integritas tagihan K1–K7 selesai (v1.127.0) |
| Sandbox | suite/build butuh `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"` dalam proses PowerShell yang sama, jalur relatif |
| Perintah gate | `npx tsc -b` · `npx eslint .` · `npm run test:sandbox` · `npm run build` · `npm run check:docs` |
| E2E | `npm run e2e` dan `npm run e2e:uiux` berbagi port 5174, berurutan, butuh izin sandbox penuh |
| Data asli | **tidak boleh dipakai** untuk pengujian; gunakan fixture sintetis/salinan |
| Kata sandi arsip | tidak tersedia; jangan menebak, menuliskan, atau memintanya |

**Sebelum menyentuh berkas apa pun:** baca `docs/kerja/ATURAN-AI.md` (terutama §1, §3, §7, §9), lalu `git status -sb` dan `git log -1`. Perlakukan perubahan yang sudah ada sebagai pekerjaan sesi lain: jangan `reset`, `checkout`, atau menghapusnya.

---

## 3. Yang sudah selesai - jangan diulang

- **PK-016–PK-019 alur Laporan ↔ Tagihan ↔ Uang** (rilis v1.131.0, commit fitur `37de0dc`, `7e35589`, `128f464`, `9069be6`):
  PK-016 satu pintu `issueReportInvoice` + dialog keputusan/tautan bersama; PK-017 papan pipeline murid paket membuka antrean paket tanpa mengubah `src/lib/financePipeline.ts`; PK-018 keadaan `draf` di `financeRows`/Uang/Beranda; PK-019 filter murid + sorot laporan dari `studentId`/`reportId` URL di tab Tagihan.
- **Keputusan K18–K24 (2026-12-15, rilis v1.132.0):** K14 Opsi B terpasang (`KondisiStep`: Pengamatan skor · Konteks sesi · Pemahaman & tindak lanjut; D27 tetap, `ResponseStep` hanya kartu skor); K15 diukur dulu — sebaran alami belum dapat disimpulkan, rumus D27 tidak diubah; simulasi sintetis 45-A lulus (pindah murid seri "Sesi ini" lalu dicatat memakai tarif baru) dan pemilik menyatakan pengujian dianggap berhasil (revisi bila berulang); D5 tetap belum terverifikasi; Lower Secondary Science tetap katalog awal; 57 PNG usang dihapus, 98 PNG yang masih dihasilkan spec tetap dilacak; butir manual 45 ditutup atas pernyataan pemilik.
- **Putaran 2026-12-15 (rilis v1.133.0):** PK-113 mendapat tes regresi repo total 0; D8 ditutup dengan antrean serial `src/dev/seedQueue.ts`; backlog audit tampilan 2026-10-01 ditutup setelah triase; K15 diukur atas ekspor 2026-08-23 (indikator P/N tidak tersedia, rumus D27 tetap); D5 diverifikasi terhadap kerangka resmi publik dan unit katalog IB ditambah (Biologi/Kimia/Fisika DP 2025, lima Bahasa B, TOK); seluruh 72 learning objective Lower Secondary Science Stage 7 dipasang; `e2e` penuh dijalankan. **Jangan diulang.**
- **Rencana cockpit PK-011–PK-015** (`docs/arsip/RENCANA-COCKPIT.md`): semua item selesai dan dirilis v1.129.0.
- **Keputusan K8–K17** selesai dan dirilis v1.130.0: PK-107/PK-104/PK-108/PK-109/PK-110 ditutup sesuai keputusan; pemilih sub-layar Keuangan permanen (K13); opsi pemetaan kondisi dan ukuran skor ditulis tanpa mengubah skor (K14–K15); atribusi topik Nasional dipisahkan (K16); katalog Cambridge 163/163 dengan sumber silabus resmi (K17).
- **Gelombang 3 / K1–K7** (integritas tagihan, statusless, no-show, kunci uang audit, foto laporan final) selesai sebagai v1.127.0; **jangan mengubah keputusan K1–K7**.
- **Audit laporan 2026-12-13**: 1A/2A, 3B, 4A, 5B, 6, 7, 8B ditutup sebagai v1.126.0.
- **Pembersihan dokumen 2026-12-15**: status basi di `PEKERJAAN.md`, `AUDIT-2026-12-13-LAPORAN-TAGIHAN.md`, `SERAH-TERIMA.md`, `CHEATSHEET.md`, dan `README.md` sudah diselaraskan. PK-113 sudah tertutup pada kode; sisa PK-113 hanya tes regresi repo khusus total 0.

---

## 4. Inventaris sisa yang harus diperiksa ulang

Baris-baris ini adalah kandidat dari dokumen; **verifikasi dulu ke `PEKERJAAN.md` dan kode** karena sebagian baris lama bisa sudah ditutup di baris lain.

**Kandidat (A) - bisa dikerjakan agen bila tidak menyentuh berkas terlarang:**

**Tidak ada kandidat (A) yang tersisa dari daftar ini.** PK-113 (tes regresi laporan total 0), D8 (antrean serial pemuat data contoh), dan backlog audit tampilan 2026-10-01 sudah ditutup 2026-12-15. Kandidat (A) baru belum diinventarisasi; baca `PEKERJAAN.md` §4.

**Butuh keputusan pemilik / tidak boleh dikerjakan tanpa izin baru:**

- **PK-108 dan berkas terlarang lain di `ATURAN-AI.md` §3** — jangan disentuh tanpa keputusan baru.
- Perubahan skema (tetap v16), penambahan pustaka, perubahan `playwright.config.ts`/`vite.config.ts`, mode gelap, CI, dan penjaga baru di luar alasan uang/data/regresi nyata.
- **Panduan IB lengkap (berbayar)** — verifikasi D5 2026-12-15 berhenti di tingkat kerangka resmi publik (halaman kurikulum + Subject Brief); panduan lengkap Programme Resource Centre/IB Store tidak diakses. Jangan mengklaim setiap sub-topik/LO lengkap tanpa dokumen itu.
- **Cambridge Lower Secondary Science Stage 8/9** — Stage 7 sudah lengkap 72 learning objective; Stage 8/9 belum dipasang. Menambahkannya membutuhkan pemilihan cakupan oleh pemilik.

**Hanya pemilik / belum bisa dibuktikan mesin:**

- Pemeriksaan mata di perangkat pemilik atas tampilan v1.132.0; pemilik menyatakan pengujian dianggap berhasil pada 2026-12-15 (K24) dan akan mengajukan revisi bila ada kekurangan. Keadaan daftar periksa diukur dengan `npm run check:docs`, bukan dihitung dari prosa.
- Rekonsiliasi data asli (kata sandi arsip tidak tersedia); bukti runtime P8 (`moneyGate`) belum dijalankan.
- `npm run e2e` penuh sudah dijalankan 2026-12-15 (hasil di §4.24 `SERAH-TERIMA.md`); `e2e:uiux` juga dijalankan. Perilaku perangkat pemilik tetap tidak dibuktikan mesin.
- **K15 (P/N):** frekuensi pasangan (P, N) belum dapat diukur karena ekspor 2026-08-23 tidak memuat indikator kondisi; diperlukan ekspor/backup berindikator. Rumus D27 tetap dan tidak ada backfill.
- WhatsApp nyata, PWA di perangkat, kamera, unduhan, cetak, kuota penyimpanan perangkat.

---

## 5. Langkah kerja yang diminta

1. **Cek awal:** `git status -sb`, `git log -1`, `node -p "require('./package.json').version"`.
2. **Verifikasi ringan sebelum memilih tugas:** `npx tsc -b` dan `npm run check:docs` (jangan jalankan suite penuh tanpa alasan; angka di `.design-audit-suite.json` harus sesuai run nyata).
3. **Pilih satu tugas kelompok (A)** dan tulis alasannya dalam satu kalimat. Bila tugas menyentuh berkas terlarang atau mengubah uang/perilaku/hapus data, pindahkan ke kelompok (B) dan pilih yang lain.
4. **Kerjakan tugas itu sampai tuntas:** mulai dari tes fokus, jangan menambah fitur di luar tugas, jangan menambah pustaka, jangan menaikkan skema, jangan mengubah keputusan final. Buat goal dan todos sebelum menyentuh berkas; tutup goal setelah selesai.
5. **Gate akhir sekali di akhir** (dari `les-ko-lui/`):
   ```powershell
   $env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
   npx tsc -b
   npx eslint .
   npm run test:sandbox
   npm run build
   npm run check:docs
   ```
   Jalankan `npm run e2e` / `npm run e2e:uiux` hanya bila tersedia izin sandbox penuh dan relevan dengan tugas/permintaan pemilik; setelah `npm run e2e`, pulihkan gambar tangkapan layar yang ikut dilacak git.
6. **Perbarui dokumen** yang benar-benar terdampak (`PEKERJAAN.md` baris riwayat, `SERAH-TERIMA.md`, atau `.design-audit-suite.json` setelah suite nyata). Jangan menomori ulang bagian dokumen. Dokumen selesai/usang dipindahkan ke `docs/arsip/` dengan banner + satu baris di `arsip/README.md`; jangan menghapus dokumen kontrak/arsip.
7. **Commit hanya bila diminta atau bila pola sesi memintanya:** tambahkan berkas satu per satu (jangan `git add -A`), lalu laporkan. Hapus sisa eksekusi di akar repo/`docs/` sebelum menutup tugas; bukti yang masih dirujuk boleh tinggal di `.design-audit/audit/<tanggal>/`.

---

## 6. Larangan

1. Jangan mengulang pekerjaan PK-016–PK-019, cockpit PK-011–PK-015, K8–K17, atau rilis yang sudah ada; jangan menaikkan versi untuk perubahan yang sudah ada di versi sebelumnya.
2. Jangan mengubah keputusan final (B1–B4, D1–D29, K1–K17, 1A/2A/3B/4A/5B/6/7/8B).
3. Jangan menyentuh `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts` (kecuali D19), `src/lib/engagement.ts` (kecuali batas D26–D28), `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, `src/template/`, `STEP_META`, prompt `aiClient.ts` di luar D12/D19/D29.
4. Jangan menambah pustaka, mengubah `playwright.config.ts`/`playwright.uiux.config.ts`/`vite.config.ts` (kecuali D10), jumlah langkah wizard, mode gelap, atau CI.
5. Jangan memakai data asli atau kata sandi arsip; gunakan fixture sintetis.
6. Jangan memasang unique index atau menaikkan skema; skema tetap **v16**.
7. Jangan menulis "void"; tidak ada status itu.
8. Jangan `git add -A`, jangan reset total (D14), jangan membuat berkas `PROMPT-*.md` baru; prompt hanya di berkas ini.
9. Jangan menyalin log panjang ke laporan; tunjuk path berkas log.
10. Jangan mengklaim menjalankan sesuatu yang tidak dijalankan; tulis "belum terbukti".

---

## 7. Batas kejujuran yang wajib disebut

- Tampilan terbaru dan perubahan PK-016–PK-019/K8–K17 belum tentu sudah dilihat pemilik di perangkat.
- Playwright membuktikan tampilan di peramban, bukan di perangkat pemilik.
- `npm run e2e` penuh dan `e2e:uiux` sudah dijalankan 2026-12-15; hasilnya di §4.24 `SERAH-TERIMA.md`.
- D5 diverifikasi hanya pada tingkat kerangka resmi publik; panduan IB lengkap berbayar tidak diakses.
- K15: ekspor 2026-08-23 tidak memuat indikator P/N; keadilan D27 belum dapat disimpulkan dan rumus tidak diubah.
- Rekonsiliasi data asli tidak dijalankan; kata sandi arsip tidak tersedia.
- Snapshot lama tanpa rincian sesi hanya bisa diperiksa totalnya.
- `check:docs` membaca catatan rilis/artefak suite, bukan jumlah tes terkini; angka tes diambil dari keluaran `npm run test:sandbox`.
- PIN Keuangan adalah gerbang tampilan, bukan enkripsi database.
- Status butir manual hanya ditutup atas pernyataan/pemeriksaan pemilik; `check:docs` menghitung tandanya, bukan menggantikan pemeriksaan mata.

---

## 8. Format laporan akhir

1. **Inventaris sisa** - kelompok (A) agen / (B) butuh keputusan / (C) hanya pemilik.
2. **Tugas yang dipilih** - satu paragraf alasan dan lingkup.
3. **Apa yang berubah** - berkas dan perilaku.
4. **Gate** - perintah dan hasil ringkas (lulus/gagal, jumlah tes, versi).
5. **Yang belum terbukti** - daftar jujur.
6. **Keputusan yang diambil sendiri** - satu baris alasan tiap keputusan.
7. **Status** - selesai / menunggu keputusan pemilik / siap rilis.
