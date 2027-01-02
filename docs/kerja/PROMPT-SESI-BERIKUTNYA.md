# PROMPT — Audit menyeluruh & penataan Les Ko Lui ke standar tertinggi (desain + rekayasa)

> **Satu-satunya berkas prompt proyek ini.** Isinya diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada
> pertentangan, `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang atas berkas ini.
>
> **Untuk:** agen AI sesi berikutnya — boleh dan diharapkan memakai subagent, papan tugas,
> skill, browser/Playwright, dan alat lain yang tersedia di sesi.
> **Disusun:** 2027-01-02. **Sifat:** audit menyeluruh dulu (baca-saja), baru eksekusi
> perbaikan bergelombang setelah bukti dan keputusan pemilik.
>
> **Potret baseline 2027-01-02 (sebelum prompt ini di-commit; verifikasi ulang!):**
> versi `1.140.1` · skema Dexie `v16` · HEAD `ca38ac2` (= `origin/main` saat itu) ·
> `npm run test:sandbox` **152 berkas / 2.034 tes lulus** · guard
> `src/__tests__/dexieGuard.test.ts` **13 tes** · rilis terakhir **v1.140.1** (2027-01-02,
> perbaikan simpan sesi terjadwal). Angka-angka ini **potret**, bukan janji; bila repo
> sudah berubah, baca ulang sumbernya (`git status -sb`, `git log -5 --oneline`,
> `package.json`, `.design-audit-suite.json`) dan jangan mengutip potret ini sebagai keadaan sekarang.

---

## 0. Misi

Lakukan **audit terdalam yang sanggup dilakukan** atas seluruh aplikasi Les Ko Lui — kode,
data, uang, alur pengguna, tampilan, aksesibilitas, keamanan, performa, PWA/offline,
pengujian, dokumentasi, dependensi — dengan memanfaatkan semua kapabilitas sesi. Cari
cacat nyata dan risiko yang **bisa dibuktikan**, bukan kesan. Tulis laporan yang bisa
diperiksa ulang; susun rencana perbaikan berurutan; lalu eksekusi gelombang perbaikan
yang tidak membutuhkan keputusan pemilik (dan yang sudah diputuskan), masing-masing dengan
penjaga yang terbukti bisa gagal.

Sasaran akhirnya bukan "menulis ulang semuanya", melainkan aplikasi yang **benar, jelas,
konsisten, dapat diakses, cepat, tahan kehilangan data, dan enak dipakai** menurut teori
desain dan rekayasa terbaik — **tanpa** melanggar keputusan pemilik yang sudah final, berkas
terlarang, atau keamanan data.

Yang dimaksud "teori desain": hierarki visual, skala spasi & tipografi, konsistensi,
kontras (WCAG 2.2 AA: teks normal ≥ 4,5:1; teks besar/komponen UI ≥ 3:1), ukuran target
sentuh, pengenalan alih-alih ingatan, pencegahan & pemulihan galat, umpan balik
(loading/kosong/sukses/gagal), affordance, progressive disclosure, mobile-first 390 px,
dan empati terhadap teks berbahasa Indonesia. Yang dimaksud "teori coding terbaik":
pemisahan tanggung jawab, functional core / imperative shell, kohesi tinggi-gandengan
rendah, tipe domain eksplisit, fungsi murni untuk uang & tanggal, penanganan galat
eksplisit, idempotensi, transaksi atomik, keamanan by default, keteruji, tanpa abstraksi
prematur, tanpa kode mati, tanpa duplikasi yang berbahaya.

**Semua temuan harus dapat ditunjukkan lokasinya (berkas:baris) dan buktinya (perintah,
keluaran, pengukuran, tangkapan layar). Kalau tidak bisa, itu pertanyaan atau dugaan,
bukan temuan.**

---

## 1. Wajib dibaca & diverifikasi sebelum menyentuh apa pun

Dari `les-ko-lui/`:

1. `docs/kerja/ATURAN-AI.md` — **§1, §3, §4 (semua keputusan), §7, §8, §9**. ATURAN-AI
   adalah aturan tertinggi.
2. `docs/kerja/PEKERJAAN.md` — §3–§5 (spesifikasi PK, sisa pekerjaan, daftar periksa
   manual pemilik); `docs/kerja/SERAH-TERIMA.md` — kepala + §4 terbaru + §6;
   `docs/kerja/REGISTER-KODE.md`; `docs/kerja/CHEATSHEET.md`;
   `docs/kerja/PANDUAN-CEK-DI-HP.md`.
3. `README.md`, `docs/README.md` (peta dokumen), `package.json`, `tsconfig*.json`,
   `eslint.config.js`, `vite.config.ts`, `playwright*.config.ts`, dan panduan
   `docs/01`–`07` yang relevan dengan dimensi yang Anda audit.
4. Kode yang diaudit: `src/`, `scripts/`, `api/`, `e2e/`, `e2e-uiux/`, `e2e-pwa/`.

Lalu **verifikasi keadaan** dengan perintah, bukan ingatan:

```
cd les-ko-lui
git status -sb
git log -5 --oneline
node -p "require('./package.json').version"
Get-Content .design-audit-suite.json   # bila ada
```

- Ada proses lain yang bisa menulis repo ini: **jangan** merevert atau menghapus perubahan
  asing; catat keadaan awal di laporan.
- **Jangan** `git add -A` / `git add .`; **jangan** `--amend` / force-push; **jangan**
  mengubah riwayat git.
- Jangan mengulang suite hanya untuk membuktikan hal yang belum berubah. Suite lengkap
  sekali di awal **hanya bila perlu** baseline; sekali di akhir tiap gelombang kode.
- Sisa pekerjaan untuk manusia ada di `PEKERJAAN.md` §4–§5. Audit ini **menambah** temuan
  ke sana (tanggal + sumber), tidak menghapus butir lama. Daftar periksa manual §5 hanya
  boleh dicentang pemilik, bukan agen.

---

## 2. Batas keras (melanggar = tugas gagal)

**2.1 Berkas terlarang `ATURAN-AI.md` §3 — jangan disentuh tanpa keputusan pemilik baru:**
`src/db/db.ts` · `src/lib/crypto.ts` · isi `formatRupiah()` · `src/lib/waBilling.ts` ·
`src/lib/invoicePresentation.ts` · `src/lib/engagement.ts` (kecuali D26–D28) ·
`src/lib/finance.ts` · `src/lib/financePipeline.ts` · `src/lib/csv.ts` · seluruh
`src/template/` · `STEP_META` di `src/screens/captureSession/constants.ts` · prompt di
`src/lib/aiClient.ts` · `playwright.config.ts` / `vite.config.ts` (kecuali yang dibuka D10).

**2.2 Dilarang tanpa keputusan pemilik:** menambah pustaka baru; mengubah
`playwright.config.ts` / `vite.config.ts` di luar yang dibuka keputusan; mengubah jumlah
langkah wizard dari enam; menghidupkan mode gelap; mengaktifkan integrasi berkelanjutan
(CI) di GitHub; mengubah skema Dexie (tetap `v16`) atau data asli; menghapus data;
mengubah arti nominal/tagihan.

**2.3 Keputusan pemilik final — jangan dibuka kembali tanpa laporan gejala baru yang
terbukti:** B1–B4; D1–D29; K1–K28; M1–M7; F12-A; F7-A; dan keputusan "Tetap" di §4.1
(navigasi tiga pintu + satu aksi, Beranda tanpa uang, papan pipeline di blok "Perlu
ditagih", wizard enam langkah, aplikasi terang permanen, tab murid Ringkas·Sesi·Progres·
Proyek, fokus Android, ukuran dasar 15 px, dialog konfirmasi internal). Daftar lengkap
ada di ATURAN-AI §4 — **baca, jangan mengandalkan ingatan.**

**2.4 Hanya tiga jenis hal yang boleh ditanyakan ke pemilik** (selain izin khusus yang
diminta atas bukti): (1) mengubah **uang**, (2) mengubah **perilaku pengguna**, (3)
menghapus **data**. Di luar tiga hal itu putuskan sendiri dan catat alasannya satu baris.
Izin khusus terpisah diperlukan untuk menyentuh berkas §3, menambah pustaka, mengubah
konfigurasi, mengaktifkan CI, push/deploy, dan aksi dashboard Vercel/Google Cloud.

**2.5 Keamanan & data:**
- Jangan pernah meminta, menampilkan, menyalin, atau menulis rahasia (API key, Client
  Secret, refresh token, passphrase, `BACKUP_API_SECRET`, PIN) ke chat, laporan, repo,
  tangkapan layar, atau log.
- Jangan menguji data asli secara destruktif; jangan menjalankan reset total (D14); jangan
  memulihkan backup asli; jangan memakai akun Google Drive asli untuk uji hapus/tulis.
  Semua uji memakai data sintetis/fixture.
- Jangan mengubah Vercel/Google Cloud/dashboard env atas inisiatif sendiri; jangan klik
  Save/Delete di sana tanpa izin eksplisit.
- PIN adalah gerbang **tampilan**, bukan enkripsi database. Jangan menjanjikan sebaliknya.
- `auditLog` sengaja tidak ikut backup (per perangkat) — jangan "memperbaiki" itu diam-diam.
- `leskolui_drive_pass` sengaja dipertahankan oleh F12-A — jangan ubah tanpa keputusan baru.

**2.6 Dokumen:** jangan membuat berkas `PROMPT-*.md` baru; prompt hanya di berkas ini.
Jangan menghapus dokumen (pindahkan ke arsip sesuai ATURAN-AI §2/§9). Jangan menaikkan
versi untuk perubahan yang sudah ada di versi sebelumnya.

---

## 3. Metode & orkestrasi: pakai semua kapabilitas sesi

**3.1 Goal + todos wajib (ATURAN-AI §1.1).** Sebelum menyentuh berkas, buat `create_goal`
dengan sasaran terukur (mis. "audit 10 dimensi selesai + laporan + gelombang 1–2
tervalidasi") dan `todo_write` untuk semua langkah. Perbarui segera; tutup goal dan semua
todo sebelum laporan akhir. Bila alat tidak tersedia, tulis itu sebagai batas kejujuran.

**3.2 Subagent — untuk cakupan paralel yang luas.**
- Gunakan `subagent` / `subagent_fork` untuk **audit baca-saja** per dimensi (§4).
  Direktori ini cocok dengan 6–8 subagent, misalnya: (1) arsitektur & kualitas kode,
  (2) data + uang (baca-saja), (3) UI/UX + aksesibilitas, (4) alur pengguna + pengujian,
  (5) keamanan + dependensi, (6) performa + PWA/offline, (7) dokumentasi & kontrak,
  (8) pemeriksa silang/red-team temuan teratas.
- Setiap brief subagent wajib memuat: wilayah/dimensi, batasan (baca-saja, **dilarang**
  menulis berkas/menjalankan git/memakai data asli/menampilkan rahasia), format keluaran
  §5, permintaan menyertakan `berkas:baris` + perintah/bukti, kewajiban menyebut hal yang
  **tidak** diperiksa, dan batas waktu yang wajar.
- Maksimal 8 subagent aktif bersamaan. Jangan memberi dua subagent wilayah tulis yang
  sama. Root **wajib memverifikasi** setiap temuan subagent (baca ulang baris yang
  dirujuk, jalankan ulang tes/perintah yang relevan) sebelum memasukkannya ke laporan.
  Jangan memasukkan temuan yang tidak bisa ditunjukkan lokasinya atau yang bertentangan
  dengan keputusan pemilik tanpa menandainya.
- Subagent **tidak boleh**: `git add/commit/push`, mengubah berkas pada fase audit,
  memanggil layanan berbayar, atau menyentuh data asli.

**3.3 Papan tugas bersama (bila tersedia).** Gunakan `team_task_*` untuk satu tugas per
dimensi/pekerjaan dengan `write_scopes` yang tidak tumpang tindih; gunakan `blocked_by`
untuk urutan (audit → keputusan → implementasi → gate). Satu pemilik per berkas; klaim
tugas sebelum mulai dan selesaikan setelah terverifikasi. Bila tidak tersedia, tiru
dengan goal/todos.

**3.4 Skill yang relevan (bila tersedia di katalog sesi).** Muat dan ikuti:
`dsh-jebakan-kerja` (jebakan Windows/DSH proyek ini) · `browser-bug-verification`
(reproduksi bug UI di browser → penjaga regresi yang terbukti bisa gagal) ·
`pagar-uji-yang-bisa-gagal` (uji mutasi/assertion, bukan crash) ·
`docs-contract-system` (kontrak dokumen + gate) · `refactor-insight` (diagnosis bau kode
& prioritas refactor) · `writing-guard` (untuk suntingan naskah/dokumen panjang). Jangan
memuat skill yang tidak relevan. Bila skill tidak tersedia, lakukan langkah intinya
secara manual dan sebut batasnya.

**3.5 Browser nyata (Playwright) — bukti tampilan & alur.**
- Gunakan proyek `chromium` dan `mobile` (390×844) yang sudah ada. `npm run e2e`,
  `npm run e2e:uiux`, `npm run e2e:pwa` membutuhkan izin sandbox penuh: minta sekali untuk
  satu rencana bukti yang utuh, jangan berulang-ulang.
- Untuk temuan UI: ambil tangkapan layar dan **ukur** (kontras, ukuran target sentuh,
  posisi sticky, overflow, fokus). Simpan bukti di `.design-audit/audit/<tanggal>/`.
  **Jangan** menimpa PNG yang dilacak git tanpa memulihkannya kembali; hapus `test-results/`
  sesudahnya.
- Jangan menjalankan dua dev server untuk repo yang sama; jangan menjalankan dev server
  dan suite penuh bersamaan. Server uji resmi: `npx vite --port 5174 --strictPort` (bukan
  `npm run dev -- --port …` — itu 404). Pastikan `GET /` = 200 sebelum menyalahkan aplikasi.
- Uji UI memakai data dummy/fixture; jangan menekan aksi merusak pada data nyata.
- Untuk audit desain, jadikan angka sebagai dasar: teks ≥ 12 px, kontras ≥ 4,5:1 (teks
  normal) dan ≥ 3:1 (teks besar/komponen UI), target sentuh kontrol utama ≥ 44 px, chip
  24–36 px, tidak ada kontrol tertutup sticky bar, fokus terlihat, tidak ada overflow
  horizontal pada 390 px dan 320 px.
- `ask_user_question` (bila ada) boleh dipakai untuk mengajukan keputusan pemilik dengan
  pilihan A/B lengkap konsekuensinya; bila tidak ada, tulis di laporan dan lanjutkan
  bagian yang tidak bergantung jawaban.

**3.6 Pengukuran statis & alat bantu.**
- `npm run measure loc` (berkas besar), `npx tsc -b`, `npx eslint .`, `npm run check:docs`;
  `npm audit` **tanpa** `--fix --force`; alat graf kode (`crg_*`) bila tersedia untuk peta
  dependensi/ketergantungan; `web_search`/`web_fetch` hanya untuk standar (WCAG 2.2, Core
  Web Vitals, praktik keamanan) dan **sitasi sumbernya**.
- Skrip pemeriksa sementara ditaruh di `.design-audit/audit/<tanggal>/` (bukan di repo,
  bukan di root) dan dihapus setelah tidak dipakai; alat ukur wajib punya self-test bila
  dipakai untuk klaim.
- Jangan membuat "penjaga palsu" yang tidak bisa gagal. Setiap penjaga baru harus bisa
  dibuktikan gagal dengan mutasi/assertion (lihat skill `pagar-uji-yang-bisa-gagal`).
- Jangan mengklaim alat yang tidak tersedia; tulis "tidak tersedia/tidak dijalankan".

**3.7 Layanan berbayar/AI eksternal:** tidak relevan untuk audit ini; jangan memakai
layanan berbayar tanpa izin. Jangan mengirim data pengguna ke layanan luar.

---

## 4. Dimensi audit wajib (A–J)

Untuk setiap dimensi kumpulkan: temuan berbukti, pengukuran, dan pertanyaan pemilik (bila
ada). Tidak boleh ada dimensi yang dilewati tanpa alasan yang ditulis.

**A. Arsitektur & kualitas kode.**
Peta modul & lapisan (`src/lib` murni ↔ `src/db/repos` ↔ `src/screens`/`components`;
tidak ada impor terbalik) · dependensi melingkar · berkas/komponen raksasa (ukuran baris +
efeknya) · duplikasi logika uang/tanggal/status · abstraksi bocor atau prematur ·
`any`/cast tak aman · penanganan galat (catch kosong, pesan galat mentah ke UI) · efek
samping di render · pelanggaran aturan hook · kode mati/ekspor tak terpakai · TODO/FIXME ·
penamaan/komentar yang menyesatkan · state global dan sumber kebenaran ganda · fungsi yang
bisa disederhanakan tanpa mengubah perilaku. Jangan mengubah perilaku saat merapikan.

**B. Data & IndexedDB.**
Skema `v16`, indeks (pakai dan perluas `src/__tests__/dexieGuard.test.ts`), transaksi
(rantai baca/tulis), migrasi v3→v16, integritas referensial (sesi ↔ laporan ↔ tagihan ↔
pengeluaran ↔ murid), draf `captureDrafts`, hapus murid (cascade & tautan), audit log
(termasuk yang sengaja tidak ikut backup), backup/restore (format v2, enkripsi, validasi,
pre-restore, checkpoint), multi-tab/versionchange, kuota & pembersihan Blob (foto, tanda
tangan), seed dummy, idempotensi, race autosave vs simpan sesi. Uji dengan
`fake-indexeddb`/data sintetis.

**C. Uang, laporan, tagihan (baca-saja; berkas terlarang tetap terlarang).**
Satu sumber tarif/biaya (`sessionCost`, `rateSnapshot`, `costOverride`), per-sesi vs
bulanan, paket lintas bulan, penerbitan/adopsi/duplikat/koreksi invoice, status
PAID/UNPAID/manual, aging `todayWIB`, periode laporan, laporan draft/final/statusless/
shared, pembekuan laporan final, pembulatan & format Rupiah, CSV, kesamaan total laporan
= tagihan = invoice (M1), "uang yang sudah lunas tidak berubah". **Jangan mengubah**
`finance.ts`, `financePipeline.ts`, `csv.ts`, `invoicePresentation.ts`; laporkan temuan
dan usulan, bukan patch. Uji invarian dengan fixture sintetis; bandingkan keputusan §4
dengan kode dan teks UI.

**D. UI/UX, desain visual, aksesibilitas.**
Inventaris token (warna, tipografi, spasi, radius, bayangan, motion); konsistensi
komponen (tombol, chip, sheet/modal, form, daftar, kartu, empty state, toast, confirm);
hierarki & kepadatan pada 390×844 dan 320 px; kontras & ukuran teks (ukur); target sentuh;
fokus/keyboard/screen reader (label, role, urutan fokus, trap fokus, Escape); sticky bar
vs kontrol; state loading/kosong/galat/sukses; teks Indonesia (jelas, humanis; istilah
dokumen orang tua per D19); konsistensi keputusan tampilan (Beranda tanpa uang, tiga pintu
+ satu aksi, tanpa mode gelap, wizard enam langkah). Tunjukkan bukti screenshot/pengukuran,
bukan selera. Perubahan visual = perubahan perilaku pengguna → minta keputusan pemilik
sebelum mengubah (bukan pada fase audit).

**E. Alur pengguna & state.**
Daftar semua rute & alur kritis dan uji/periksa: pertama buka/instal PWA · Beranda (Hari
Ini) · Catat Sesi (enam langkah: Jadwal, Materi, Kondisi, Detail, Catatan, Bukti; simpan
dari langkah 5/6; draf; foto/tanda tangan; closeout/tindak lanjut; menandai selesai sesi
terjadwal) · Murid (Ringkas, Sesi, Progres, Proyek; tambah/ubah/nonaktifkan/hapus ber-PIN)
· jadwal (buat, ubah, seri, pindah, batalkan, batalkan masal, no-show, jadwalkan ulang) ·
Laporan (buat, teks, AI, finalkan, bagikan, ekspor, buka kunci) · Uang/Tagihan (gerbang
PIN, tagihan, invoice, tandai lunas, koreksi duplikat, pengeluaran, rekap) · Pengaturan
(profil, tarif, AI, PIN, backup/restore, data contoh, reset) · PWA update/offline · error
boundary · navigasi kembali/deep link · tombol kembali Android. Cari: langkah buntu,
validasi yang bisa dilewati, klik ganda/dobel simpan, kehilangan isian, modal tak bisa
ditutup, tombol mati tanpa alasan, teks yang menjanjikan perilaku yang tidak ada, data
hilang saat pindah halaman/refresh. Setiap temuan UI/alur: reproduksi di browser +
usulan penjaga regresi.

**F. Keamanan, privasi, ketahanan.**
Rahasia & konfigurasi (tidak ada secret di repo/log/chat; CSP `object-src 'none'`,
`frame-ancestors 'none'`, `connect-src` tanpa wildcard tak perlu); relay Drive (metode,
rate limit, fail-closed, error generik, no-store); OAuth scope & origin (dokumentasikan,
jangan ubah Console); PIN (gerbang tampilan, lockout, reset); enkripsi backup (algoritma,
derivasi kunci, passphrase tersimpan di perangkat — F12-A dihormati); validasi input &
berkas backup (untrusted); XSS (`dangerouslySetInnerHTML`, URL), CSV/formula injection;
kunci & data `localStorage`; kegagalan jaringan; `npm audit`; izin browser (kamera,
unduhan); AI (penyimpanan API key, biaya, timeout, retry manual, batas B4, larangan
menaksir skor D29, prompt yang dilindungi). Jangan menampilkan nilai rahasia; laporkan
celah dengan bukti dan dampak.

**G. Pengujian & penjaga.**
Inventaris tes per domain (unit/repo/UI/sumber); cakupan alur kritis & uang/data; tes yang
dilewati/di-skip/fokus; flakiness & ketergantungan waktu; assertion yang lemah ("tidak
crash"); apakah penjaga lama masih bisa gagal (uji mutasi sampel); celah tes paling
berisiko; kecepatan suite; isolasi fixture; artefak tes. Jangan menambah penjaga tanpa
alasan nyata; usulkan penjaga yang menutup celah risiko dan tunjukkan cara membuktikannya
bisa gagal. **Selalu** jalankan tes fokus saat menulis perbaikan; gate lengkap di akhir
gelombang.

**H. Performa, PWA, offline, penyimpanan.**
Ukur (bukan kira-kira): berat bundle vs anggaran (`verify-bundle-budget`), route lazy,
waktu muat, jumlah render/efek, query IndexedDB pada data besar (pakai
`largeDataset.test.ts`/pengukuran), ukuran foto/tanda tangan & kompresi, pembersihan foto,
kuota penyimpanan, persistensi, precache SW, strategi cache, pembaruan PWA
(`registerType: "prompt"`), perilaku offline/retry, error jaringan, memori daftar besar,
latensi buka layar. Optimasi hanya setelah reproduksi lambat terukur. Jangan menambah
pustaka.

**I. Dokumentasi & kontrak.**
Cocokkan dokumen aktif dengan kode & riwayat: `ATURAN-AI` (keputusan masih akurat?),
`PEKERJAAN` (status & pekerjaan terbuka benar?), `SERAH-TERIMA` (kepala & §4 jujur?),
`REGISTER-KODE`, `README`/panduan, riwayat rilis (angka potret tidak diperbarui). Jalankan
`npm run check:docs`; cari tautan rusak, angka volatil yang diklaim sebagai keadaan,
klaim tes yang tidak cocok dengan artefak suite, rujukan bagian/berkas yang tidak ada,
keputusan yang belum tercatat. Jangan melonggarkan gate; perbaiki dokumen/gaya.
Perubahan dokumen saja → gate `npm run check:docs`.

**J. Dependensi, build, toolchain, rilis.**
`npm audit` (0 critical/high dipertahankan; jangan downgrade tanpa izin), dependensi tak
terpakai, skrip build/verifikasi (`verify-production-build`, `verify-bundle-budget`,
`check-version-sync`), keketatan `tsconfig`/eslint, kebersihan artefak, konsistensi
`package-lock`, `api/`, `vercel.json` (baca saja), proses rilis tiga berkas + kepala
SERAH, `check:docs`. Laporkan tanpa mengubah konfigurasi secara sepihak.

**4.11 Titik panas yang layak diperiksa lebih dulu** (petunjuk, bukan kesimpulan; buktikan
sendiri): berkas besar & kompleks — `src/screens/CaptureSession.tsx`,
`src/screens/MonthlyReport.tsx`, `src/screens/Payments.tsx`,
`src/screens/StudentDetail.tsx`, `src/db/repos/paymentRepo.ts`,
`src/db/repos/sessionRepo.ts`, `src/lib/backup.ts`, `src/lib/aiClient.ts`, `Settings*`;
transaksi Dexie & guard-nya; backup/restore + `captureDrafts`; alur uang/laporan final/
lunas; e2e yang dulu flaky; PWA update/precache; aksesibilitas 390/320 px; dokumen yang
angka/klaimnya berpotensi basi; butir `PEKERJAAN.md` §4 yang belum tertutup (mis. 45-A/45-B
"ganti murid") — periksa statusnya, jangan langsung mengubah perilaku.

---

## 5. Bukti, keparahan, dan larangan menebak

**5.1 Format temuan wajib:**
`ID` (mis. `A-01`) · **Dimensi** · **Keparahan** · **Lokasi** (`berkas:baris`) · **Bukti**
(kutipan kode/perintah + keluaran singkat) · **Dampak** (uang/data/perilaku/tampilan/
keamanan) · **Melanggar keputusan?** (ya/tidak + kode) · **Jenis keputusan** (uang/
perilaku/data/lainnya) · **Usulan perbaikan** · **Uji/penjaga yang akan ditambah** ·
**Risiko & perkiraan usaha**.

**5.2 Rubrik keparahan:**
- **Kritis:** kehilangan/kerusakan data, uang salah/tertagih salah, alur inti tidak bisa
  diselesaikan, rahasia bocor, laporan final berubah diam-diam.
- **Mayor:** alur inti terganggu/sering, pelanggaran keputusan pemilik, pelanggaran WCAG
  yang menghalangi, crash layar, build gagal, data tidak konsisten yang terlihat pengguna.
- **Minor:** inkonsistensi tampilan/teks, kode sulit dirawat tanpa dampak langsung,
  dokumentasi tidak akurat (kecuali menyesatkan uang/data).
- **Catatan:** saran/observasi tanpa cacat yang terbukti.

Jangan menaikkan keparahan tanpa dampak yang bisa ditunjukkan. Jangan menghitung temuan
ganda lintas dimensi (rujuk ID yang sama). Bedakan tegas **fakta** (terukur/dibaca),
**inferensi** (penafsiran), dan **belum terverifikasi**. Setiap temuan harus bisa
ditunjukkan lokasinya; kalau tidak, itu pertanyaan.

**5.3 Verifikasi:** temuan subagent diverifikasi root; temuan UI direproduksi di browser
(bila memungkinkan) atau diberi alasan kenapa belum; temuan uang/data diuji dengan skenario
sintetis; temuan keamanan diberi bukti tanpa mengekspos rahasia. Kutip hasil perintah,
bukan ingatan. Untuk setiap dimensi, tulis juga apa yang **tidak** diperiksa.

---

## 6. Alur kerja enam fase

**Fase 0 — Orientasi (wajib).** Baca §1, verifikasi git/versi/suite/artefak, catat potret
awal, perhatikan perubahan asing. Jangan mengubah apa pun. Buat goal + todos sekarang.

**Fase 1 — Audit paralel (baca-saja).** Bagi A–J ke 6–8 subagent (kelompokkan yang saling
terkait, mis. B+C uang/data; D+E UI/alur; F+J keamanan/toolchain; G tes; H performa; A
kode; I docs; satu pemeriksa silang). Jalankan pemeriksaan statis/ukur di root. Kumpulkan
temuan mentah, lalu **root** memverifikasi, menduplikasi, dan menolak yang tanpa bukti.

**Fase 2 — Sintesis & laporan.** Tulis laporan audit di folder `docs/kerja/` dengan nama
berkas `AUDIT-MENYELURUH-<YYYY-MM-DD>.md` (sesuaikan tanggal), berisi: ringkasan eksekutif
(≤10 temuan teratas + 3 keputusan paling mendesak); metode & cakupan (termasuk yang tidak
diperiksa); tabel temuan per dimensi; pengukuran; peta keputusan pemilik; rencana
gelombang; status eksekusi; batas kejujuran. Simpan bukti di
`.design-audit/audit/<tanggal>/`. Perbarui `PEKERJAAN.md` (tambahkan temuan terbuka dengan
tanggal + sumber) dan `SERAH-TERIMA.md` (kepala + §4 + §6) pada putaran yang sama;
`npm run check:docs` wajib hijau. Tanyakan hanya hal yang menurut §2 wajib ditanyakan
(+ izin yang diperlukan) — jangan menunggu jawaban untuk memulai bagian yang tidak
bergantung keputusan.

**Fase 3 — Rencana gelombang.** Urutkan berdasarkan risiko: (1) uang/data/keamanan;
(2) alur inti & crash; (3) aksesibilitas & kebenaran teks; (4) arsitektur & duplikasi;
(5) performa/PWA; (6) kosmetik/dokumentasi. Setiap gelombang: sasaran, berkas, dependency,
risiko, penerimaan terukur, penjaga yang akan ditambah (dan cara membuktikannya bisa
gagal), perintah gate, rollback. Gelombang tidak boleh mencampur perubahan uang/perilaku
dengan perubahan mekanis.

**Fase 4 — Eksekusi bergelombang.** Untuk item tanpa keputusan (atau yang sudah
diputuskan), kerjakan satu gelombang sampai tuntas: perubahan kecil yang bisa di-review;
tes dulu (red→green) atau penjaga yang terbukti gagal; patch memakai jangkar baris utuh
(jangan `Get-Content`/`Set-Content` untuk UTF-8; PowerShell 5.1: `[IO.File]::WriteAllText`
+ `UTF8Encoding($false)`); akhir baris LF; jangan merantai gate + commit. Setelah tiap
gelombang: tes fokus + gate sesuai matriks §8 + perbarui dokumen status. Untuk temuan yang
butuh keputusan: jangan patch; siapkan pertanyaan §9.

**Fase 5 — Penutupan.** Gate terakhir sekali; commit selektif per berkas (hanya dengan
izin pemilik; jangan `git add -A`), push hanya dengan izin & sandbox penuh; rilis hanya
bila pemilik memutuskan (tiga berkas + kepala SERAH; jangan naikkan versi untuk perubahan
yang sudah ada di versi sebelumnya). Hapus sisa eksekusi (skrip sementara, log tes,
`test-results/`, berkas sementara; bukti yang dirujuk boleh tinggal di
`.design-audit/audit/<tanggal>/` sampai rilis berikutnya). Ganti berkas prompt ini dengan
prompt sesi berikutnya bila masih ada sisa. Tutup goal + todos. Tulis laporan akhir (§9).

---

## 7. Aturan implementasi & kualitas

- **Tanpa perubahan perilaku tersembunyi.** Refactor murni harus mempertahankan keluaran;
  perilaku berubah hanya dengan keputusan pemilik.
- **Satu sumber kebenaran** untuk uang, tanggal, status laporan, PIN, skema; jangan
  menyimpan hitungan yang bisa dihitung ulang; angka di prosa dihitung ulang dari sumber.
- **Uang:** satu rumus `sessionCost`; `costOverride` pernyataan eksplisit tutor yang tidak
  boleh dihitung ulang; `rateSnapshot`; total laporan/tagihan/invoice cocok; laporan final
  & lunas kebal; laporan tanpa status = final; berkas finansial terlarang hanya diaudit
  baca-saja.
- **Data:** tulis dalam transaksi yang memuat **semua** tabel yang disentuh; idempoten;
  jangan hapus data tanpa izin; backup/restore sinkron; pesan galat informatif tanpa
  membocorkan rahasia; tidak ada data asli di log/screenshot.
- **UI:** ikuti token & komponen yang ada; jangan menambah mode gelap; jangan mengubah
  enam langkah wizard; jangan menampilkan uang di Beranda; kontrol utama ≥ 44 px, chip
  24–36 px; kontras ≥ 4,5:1; fokus terlihat; label/aria; tanggal WIB; teks Indonesia
  sesuai gaya proyek; dialog konfirmasi internal (bukan `confirm()`/`alert()`).
- **Penjaga:** setiap bug nyata yang diperbaiki mendapat tes/penjaga yang **terbukti gagal
  tanpa perbaikan** (uji mutasi: lepas perbaikan → assertion gagal, bukan crash). Penjaga
  baru hanya untuk risiko nyata; jangan melonggarkan penjaga lama; gate harus mencakup
  seluruh cakupan repo.
- **Jangan** menulis ulang modul besar hanya demi "kerapian" tanpa ukuran & penerimaan;
  jangan abstraksi prematur; jangan perubahan yang tidak bisa diuji.

---

## 8. Gate, lingkungan, & rilis

- Jalankan dari `les-ko-lui/`. Shim sandbox untuk vitest/build:
  `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"` dalam proses PowerShell yang
  sama dengan perintah npm (jalur relatif; tanpa itu `npm test`/`build` gagal `spawn EPERM`).
- **Matriks gate (ATURAN-AI §1.1):** dokumen saja → `npm run check:docs`; kode biasa
  (≤3 berkas, bukan uang/data) → `npx tsc -b`; kode yang menyentuh uang/data tersimpan
  atau >3 layar → `npx tsc -b` + `npm run test:sandbox` + `npm run build`; tampilan →
  Playwright sekali per tugas besar. `npx eslint .` sekali sebelum menutup tugas besar.
  E2E butuh izin sandbox penuh.
- **Perintah resmi:** `npx tsc -b`, `npm run test:sandbox`, `npm run build`,
  `npm run check:docs`, `npx eslint .`, `npm run measure loc`, `npm run e2e`,
  `npm run e2e:uiux`, `npm run e2e:pwa`, `npm run check:build`.
- Jangan menjalankan dev server dan suite penuh bersamaan; satu dev server per repo;
  server uji `npx vite --port 5174 --strictPort` (bukan `npm run dev -- --port …`, itu
  404); pastikan `GET /` 200.
- Jangan merantai gate + commit. `git add <path>` eksplisit; jangan `git add -A`;
  `git commit` bisa keluar 1 dengan peringatan padahal sukses — cek `git log`, jangan
  mengulang commit; jangan mengubah commit yang sudah ada.
- **Sisa eksekusi** tidak boleh ditinggal di akar repo/docs: `test-results/`,
  `typecheck-output.txt`, skrip sekali pakai, log, profil browser, anchor/row. Alat bantu
  sementara hanya di `.design-audit/audit/<tanggal>/`; bukti yang dirujuk laporan boleh
  tinggal di sana; hapus yang tidak dirujuk. PNG e2e yang dilacak git dipulihkan.
- **Gate dokumen:** angka volatil di dokumen aktif harus ditandai "potret <tanggal>" atau
  ditulis cara mengukurnya, bukan klaim keadaan; `npm run check:docs` wajib 0 pelanggaran;
  jangan melonggarkan gate; `docs/...` di dalam backtick dihitung sebagai rujukan — pakai
  *miring* untuk berkas yang sudah tiada. Jangan menaruh angka tes manual di dokumen aktif.
- **Rilis hanya atas keputusan pemilik:** `package.json` (versi) + `src/lib/version.ts`
  (entri teratas `CHANGELOG`, judul menyebut semua isi) + `docs/RIWAYAT-RILIS.md` (satu
  baris) + kepala `SERAH-TERIMA.md` pada putaran yang sama. Jangan menaikkan versi untuk
  perubahan yang sudah ada di versi sebelumnya. Jangan deploy/ubah dashboard Vercel atau
  Google Cloud tanpa izin; verifikasi build PWA di Vercel milik pemilik.

---

## 9. Format laporan & pertanyaan

**9.1 Laporan audit di berkas** (di folder `docs/kerja/`; lihat Fase 2):
1. Ringkasan eksekutif — ≤10 temuan teratas + 3 keputusan paling mendesak.
2. Cakupan & metode — dimensi A–J, alat, berkas, perintah; daftar yang **tidak** diperiksa.
3. Tabel temuan — format §5, diurutkan keparahan; ID stabil (`A-01`, `B-03`, …), rujukan
   silang tanpa duplikasi.
4. Pengukuran — angka yang benar-benar diukur (kontras, target sentuh, bundle, waktu,
   jumlah baris) + tanggal + perintah.
5. Peta keputusan pemilik — tiap pertanyaan: konteks 2–3 baris; pilihan A/B (minimal dua);
   konsekuensi tiap pilihan (termasuk yang **tidak** terjadi dan risikonya); rekomendasi +
   alasan; default bila tidak dijawab.
6. Rencana gelombang — urutan, dependency, risiko, penerimaan, penjaga, gate.
7. Status eksekusi — apa yang sudah dikerjakan (bila ada) + hasil gate per gelombang.
8. Batas kejujuran — yang belum terbukti, alat yang tidak tersedia, perubahan asing di
   working tree.

**9.2 Laporan ke pemilik (chat, ringkas — ATURAN-AI §8):** (1) apa yang berubah dalam
bahasa manusia; (2) perintah yang dijalankan + hasilnya, sekali saja; (3) yang belum
selesai/temuan yang belum dikerjakan; (4) keputusan sendiri + satu baris alasannya.
Sertakan tautan berkas audit. Jangan menyalin log panjang.

**9.3 Format pertanyaan pemilik:** konteks 2–3 baris; pilihan ≥2 huruf; konsekuensi tiap
pilihan; rekomendasi + alasan; default bila tidak dijawab. Hanya untuk hal di §2.4 (plus
izin khusus yang diminta atas bukti).

---

## 10. Definisi selesai (centang jujur, jangan mengklaim)

- [ ] Baseline terverifikasi; tidak ada perubahan tanpa jejak.
- [ ] Dimensi A–J tercakup (atau ketidakcakapan disebut dengan alasan).
- [ ] Semua temuan ber-ID, berlokasi, berbukti, berlabel fakta/inferensi/belum terverifikasi.
- [ ] Temuan ganda digabung; keparahan mengikuti rubrik; tidak ada tuduhan tanpa bukti.
- [ ] Keputusan pemilik yang diperlukan terdaftar dalam format §9.3.
- [ ] Rencana gelombang ada, berurutan, dengan penjaga & gate.
- [ ] Perbaikan yang dikerjakan memiliki tes/penjaga yang terbukti gagal tanpa perbaikan;
      gate relevan hijau.
- [ ] Berkas terlarang & keputusan pemilik tidak dilanggar; tidak ada rahasia bocor; tidak
      ada data asli terpakai.
- [ ] Dokumen (laporan, PEKERJAAN, SERAH-TERIMA) diperbarui; `npm run check:docs` hijau.
- [ ] Sisa eksekusi dihapus; working tree hanya memuat perubahan yang disengaja.
- [ ] Goal/todos ditutup; prompt sesi berikutnya diganti bila masih ada sisa.

---

## 11. Batas kejujuran awal

- Angka baseline di kepala berkas adalah potret 2027-01-02; bisa basi. Jangan mengutipnya
  sebagai keadaan sekarang tanpa verifikasi ulang.
- Alat (subagent, papan tugas, skill, Playwright, crg, browser, ask_user_question) bisa
  tidak tersedia sesuai sesi; sebut yang tidak ada dan jangan mengklaim sudah memakainya.
- Perilaku perangkat pemilik (PWA terpasang, kamera, unduhan, cetak, WhatsApp, kuota,
  Google Drive asli) berada di luar jangkauan mesin; uji di perangkat adalah milik pemilik.
- Perubahan dashboard Vercel/Google Cloud di luar wewenang agen kecuali ada izin eksplisit;
  jangan menampilkan nilai rahasia.
- Repo bisa ditulis proses lain; jangan menyimpulkan "hilang" tanpa cek `git status`/`git log`.
- Laporan audit adalah potret; keadaan bisa berubah setelahnya. Jangan mengklaim "sempurna";
  klaim yang boleh adalah tingkat cakupan, bukti, dan sisa yang belum terverifikasi.

---

## 12. Penutup

Mulailah dari §1, bukan dari mengedit kode. Selesaikan fase audit sampai laporan berbukti
dan peta keputusan tersusun sebelum menyentuh berkas aplikasi untuk perbaikan. Bila waktu
atau alat membatasi, utamakan: **(1) uang & data, (2) alur inti & crash, (3) aksesibilitas
& kebenaran teks, (4) arsitektur & duplikasi, (5) performa/PWA, (6) kosmetik & dokumentasi**
— dan tulis dengan jujur apa yang belum tercakup. Anda dinilai dari kebenaran temuan,
bukti yang bisa diperiksa ulang, dan perbaikan yang tidak merusak apa pun — bukan dari
banyaknya berkas yang diubah.
