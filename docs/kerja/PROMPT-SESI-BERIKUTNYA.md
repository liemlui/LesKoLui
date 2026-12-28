# PROMPT — Sesi keputusan pemilik: F12 (sisa kunci setelah "Hapus Semua Data") & F7 (pipeline paket lintas bulan)

> **Satu-satunya berkas prompt proyek ini.** Isi berkas ini diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada pertentangan,
> `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.
>
> **Untuk:** agen AI sesi berikutnya. **Sifat:** sesi keputusan pemilik — **jangan mengubah kode
> sebelum pemilik memilih opsi** di §3 dan §4; setelah dipilih, kerjakan hanya yang dipilih.
> **Tanggal acuan:** 2026-12-28. **Versi berjalan:** 1.133.0. **Skema Dexie:** v16.
> **HEAD acuan:** `3b3b417`. **Keadaan awal repo:** perubahan Batch 1–4 belum di-commit dan
> berkas prompt ini — jangan di-revert.

---

## 1. Mandat

Audit 2026-12-28 sudah menutup seluruh temuan A-group (Batch 1–4). Tersisa **dua temuan yang
sengaja ditahan karena butuh keputusan pemilik**:

- **F12** — kunci `localStorage` yang tersisa setelah "Hapus Semua Data" dan teks yang
  mendampinginya (keputusan: kunci mana dibersihkan vs dipertahankan, dan apa yang dikatakan UI).
- **F7** — papan pipeline murid paket lintas bulan yang bisa salah tahap karena
  `src/lib/financePipeline.ts` menyaring laporan/tagihan dengan `month === <bulan terpilih>`
  (keputusan: membuka berkas terlarang §3 secara terbatas, atau menerima sebagai batasan, atau
  akal-akalan di lapisan lain).

**Urutan kerja sesi ini:**

1. Baca `docs/kerja/ATURAN-AI.md` (terutama §1, §3, §7, §9) lalu `PEKERJAAN.md` dan
   `SERAH-TERIMA.md` §4.28 (Batch 4). Jalankan `git status -sb`, `git log -1`, baca versi dari
   `package.json`.
2. Sajikan ringkasan keputusan §3 dan §4 di bawah kepada pemilik **apa adanya** (boleh memakai
   alat pertanyaan bila tersedia; bila tidak, tulis pertanyaan di jawaban lalu **berhenti** menunggu
   jawaban). Jangan menebak pilihan pemilik.
3. Bila pemilik sudah menjawab di sesi ini: kerjakan **hanya** opsi yang dipilih, dengan tes dan
   gate. Bila pemilik belum menjawab/menolak: jangan ubah kode apa pun; laporkan status
   "menunggu keputusan pemilik".
4. Tanyakan juga izin opsional: (a) menjalankan `npm run e2e` / `npm run e2e:uiux` (butuh izin
   sandbox penuh); (b) commit perubahan Batch 1–4 + sesi ini (tanpa `git add -A`; berkas ditambah
   satu per satu). Kerjakan hanya yang diizinkan.

**Keluaran:** laporan akhir berisi keputusan pemilik yang diterima, berkas yang berubah (bila ada),
tes/gate, dan batas kejujuran.

---

## 2. Keadaan awal & baseline

- Repo: `les-ko-lui/` di dalam `Private Tutor/`; akar workspace bukan repo git.
- HEAD: `3b3b417` (`release: v1.133.0 ...`). Versi `1.133.0`, skema Dexie `v16`.
- Batch 1–4 sudah selesai di working tree dan lulus gate terakhir (Batch 4, log
  `.design-audit/audit/2026-12-28/batch4-*.log`):
  - `npx tsc -b` exit 0
  - `npx eslint .` exit 0
  - `npm run test:sandbox` **144 berkas / 1.949 tes lulus** (`batch4-suite.log`, 2026-12-28)
  - `npm run build` exit 0
  - `npm run check:docs` exit 0 (45 butir: ✅44 ⏭1; 80 md; 349 tautan; 0 rusak)
  - `node scripts/check-docs.mjs` exit 0 (simulasi R2 lulus; `batch4-simulation.log`)
  - Catatan: `.design-audit-suite.json` sengaja tetap berisi angka lama 1.896 (byte-identik);
    baseline sah = **1.949** dari `batch4-suite.log`.
- `npm run e2e` dan `npm run e2e:uiux` **belum dijalankan** dan butuh izin sandbox penuh.
- Perubahan belum di-commit ada di working tree (Batch 1–4), termasuk berkas baru
  `src/lib/safeStorage.ts` dan `src/__tests__/safeStorage.test.ts`.
- Data asli tidak boleh dipakai; gunakan fixture sintetis. Kata sandi arsip tidak tersedia.

---

## 3. Keputusan F12 — kunci `localStorage` setelah "Hapus Semua Data"

**Fakta (hasil audit statis 2026-12-28, masih berlaku):**

- `src/screens/settings/dangerZoneActions.ts:29` hanya menghapus
  `leskolui_last_auto_backup_prompt` setelah membersihkan 12 tabel Dexie dan menulis audit reset.
- Teks `src/screens/settings/DangerZoneSection.tsx:55–58` menyatakan yang tetap ada hanya berkas
  backup (termasuk di Google Drive) dan kata sandi enkripsi backup yang mungkin tersimpan di
  browser.
- Kunci `localStorage` lain yang ada di kode dan **tidak** ikut dihapus:
  - `leskolui_relay_secret` (`src/screens/settings/backupHandlers.ts`, `BackupSection.tsx`,
    `src/lib/driveBackup.ts`)
  - `leskolui_drive_auto` dan `leskolui_drive_pass` (`src/App.tsx`, `backupHandlers.ts`) — yang
    kedua adalah kata sandi enkripsi backup (sudah disebut di teks)
  - `leskolui:ai-pricing:v1` (`src/lib/aiPricingSource.ts:22`) dan `leskolui:ai-kurs:v1`
    (`src/lib/aiKurs.ts:21`)
  - `leskolui-last-seen-version` (`src/components/ChangelogModal.tsx:6`)
  - `leskolui_nag_snooze_until` (`src/App.tsx:37`) dan `leskolui_install_snooze_until`
    (`src/lib/pwaInstall.ts:15`)
  - `attention_inbox_collapsed` (`src/screens/home/AttentionInbox.tsx:22`)
  - `pin_lockout` (`src/lib/pinLockout.ts:3`)
  - `leskolui_pin_reset_pending` (`src/lib/pinReset.ts:25`) — **wajib tetap ada** setelah reset
    agar ajakan memasang PIN baru muncul (G3-10 butir 3); jangan dihapus.
- `leskolui_chunk_reload` di `src/components/PwaPrompts.tsx` adalah `sessionStorage`, bukan
  `localStorage`.

**Pilihan untuk pemilik (minta satu):**

- **F12-A (disarankan — bersihkan cache/rahasia aplikasi, simpan passphrase):** saat reset, hapus
  `leskolui_relay_secret`, `leskolui_drive_auto`, `leskolui:ai-pricing:v1`,
  `leskolui:ai-kurs:v1`, `leskolui-last-seen-version`, `leskolui_nag_snooze_until`,
  `leskolui_install_snooze_until`, `attention_inbox_collapsed`, `pin_lockout` (plus yang sudah
  dihapus); **pertahankan** `leskolui_drive_pass` dan `leskolui_pin_reset_pending`. Perbarui teks
  `DangerZoneSection` agar akurat (sebut passphrase tetap ada, pengaturan backup Drive/relay
  direset sehingga perlu diatur ulang bila ingin backup Drive lagi).
- **F12-B (paling bersih):** seperti A, tetapi **hapus juga** `leskolui_drive_pass`; teks
  diperbarui: setelah reset tidak ada kata sandi backup yang tersisa di browser (berkas backup di
  Drive/unduhan tetap ada).
- **F12-C (pertahankan semua, cukup jujurkan teks):** tidak menghapus kunci tambahan; perbarui teks
  agar menyebut semua yang tetap ada (rahasia relay, pengaturan Drive + passphrase, cache
  tarif/kurs AI, versi terlihat, snooze pengingat, status lipat kotak, kunci lockout PIN).
- **F12-D:** tunda / tidak ubah sekarang.

**Bila dipilih A/B/C — syarat implementasi:**

- Tambahkan daftar kunci yang dibersihkan di dekat `dangerZoneActions.ts` (pakai helper storage
  aman / try-catch; jangan melempar bila storage diblokir), lalu panggil di
  `jalankanResetSemuaData()` sebelum/bersamaan `tandaiPinBelumDibuat()` — pastikan
  `PIN_RESET_PENDING_KEY` tidak ikut terhapus.
- Perbarui teks `DangerZoneSection.tsx` agar sama persis dengan perilaku.
- **Tes:** perluas tes reset (mis. `src/__tests__/pinResetInvite.test.ts` atau tes reset yang ada;
  memakai storage palsu bila perlu): kunci yang dipilih benar-benar hilang, kunci yang
  dipertahankan tetap ada, `leskolui_pin_reset_pending` tetap ditulis, audit `data.reset` tetap
  ada; jangan pakai data asli.
- Jangan mengubah tabel yang dibersihkan (12 tabel) atau skema.

---

## 4. Keputusan F7 — papan pipeline murid paket lintas bulan

**Fakta (hasil audit statis 2026-12-28, masih berlaku):**

- `src/lib/financePipeline.ts:100–103` (`buildStudentPipeline`) menyaring laporan dan tagihan
  murid dengan `r.month === month` / `p.month === month`.
- Untuk murid `session_count` dengan paket lintas bulan yang ditagih di bulan anchor berbeda
  (mis. sesi Jan–Feb, laporan/invoice ber-`month` Jan), papan untuk Februari tidak melihat
  laporan/tagihan itu; `paketDiAntrean`/`tahapPapan` (`src/screens/payments/pipelineAction.ts:59–70`)
  lalu bisa menampilkan "Antrean paket" atau `create-report` padahal sesi sudah tertagih.
- `src/lib/financePipeline.ts` termasuk berkas terlarang §3 (`ATURAN-AI.md:84`), jadi mengubahnya
  butuh keputusan/pengecualian pemilik.
- `listBillableSessionsForMonth` mengembalikan sesi billable berdasarkan tanggal sesi, dan papan
  menerima `reports`/`payments` dari Ringkasan Keuangan (semua laporan/tagihan), jadi data yang
  dibutuhkan untuk mengenali cakupan lintas bulan sudah tersedia di input.

**Pilihan untuk pemilik (minta satu):**

- **F7-A (disarankan — buka §3 secara terbatas):** izinkan perubahan **hanya** pada
  `src/lib/financePipeline.ts` (`buildStudentPipeline`) untuk mengenali laporan yang
  `sessionIds`-nya beririsan dengan sesi billable bulan terpilih (termasuk laporan
  `session_count` lintas bulan), dan tagihan yang `reportId`-nya milik laporan itu atau `month`-nya
  sama; perilaku murid bulanan/manual yang sudah ada tidak berubah. Tambahkan tes di
  `src/__tests__/financePipeline.test.ts` untuk skenario paket lintas bulan (Jan–Feb, invoice Jan,
  papan Februari) dan pastikan `financePipelineAction.test.tsx` tetap lulus. Tidak ada perubahan
  skema/UI lain.
- **F7-B (tanpa membuka §3):** terima sebagai batasan yang diketahui; catat di
  `docs/kerja/SERAH-TERIMA.md` bagian batas (dan bila perlu baris di `PEKERJAAN.md`) tanpa
  mengubah kode.
- **F7-C (lapisan papan saja, tanpa §3):** kompensasi di `RingkasanTab.tsx`/`pipelineAction.ts`
  (mis. memberi konteks cakupan paket ke papan) — perubahan lebih besar dan berisiko menyimpang
  dari definisi `buildStudentPipeline`; hanya bila pemilik memilih ini secara eksplisit, jelaskan
  konsekuensinya dulu.
- **F7-D:** tunda / tidak ubah sekarang.

**Bila dipilih A — syarat implementasi:**

- Jangan menyentuh berkas terlarang §3 lainnya; hanya `financePipeline.ts` yang dibuka terbatas
  untuk F7. Jangan mengubah keputusan D1–D29/K1–K28, skema, atau komponen UI kecuali perlu.
- Tes harus membuktikan: papan Februari untuk paket Jan–Feb yang sudah berinvoice Jan tidak lagi
  menawarkan `create-report`/"Antrean paket" untuk sesi yang sudah tercakup; murid bulanan/manual
  dengan laporan/tagihan bulan terpilih tetap berperilaku sama; paket yang memang belum ditagih
  tetap diarahkan ke antrean paket; `nextAction` lain (`send-wa`, `create-invoice`, `confirm-report`,
  `share-report`) tidak berubah.

---

## 5. Batasan & larangan

1. Sebelum pemilik memilih, **jangan mengubah kode/berkas apa pun** (kecuali bila hanya menulis
   laporan sesi ini; lebih baik tidak menyentuh berkas bila menunggu).
2. Jangan menyentuh berkas terlarang §3 selain pengecualian F7-A yang dipilih eksplisit oleh
   pemilik: `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`,
   `src/lib/invoicePresentation.ts`, `src/lib/engagement.ts` (kecuali D26–D28),
   `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`,
   `STEP_META`, prompt `aiClient.ts` di luar D12/D19/D29.
3. Jangan menambah pustaka, mengubah config (`playwright*.ts`, `vite.config.ts`), mode gelap/CI,
   atau memakai data asli. Skema tetap **v16**; tanpa unique index/migrasi/backfill.
4. Jangan `git add -A`, jangan reset total (D14), jangan membuat berkas `PROMPT-*.md` baru; prompt
   hanya di berkas ini. Jangan mengubah `PROMPT-SESI-BERIKUTNYA.md` selain bila pemilik meminta
   prompt baru.
5. Jangan menaikkan versi/rilis (`package.json`, `src/lib/version.ts`, `docs/RIWAYAT-RILIS.md`)
   kecuali diminta pemilik.
6. Jangan commit/push kecuali pemilik memberi izin di sesi ini; bila commit: tambahkan berkas satu
   per satu.
7. Jangan menyalin log panjang ke percakapan; alihkan ke
   `.design-audit/audit/<tanggal>/*.log` lalu laporkan ringkasan dan path-nya.
8. Jangan mengklaim lulus/terbukti tanpa keluaran perintah; tulis "belum terbukti" bila belum.
9. Bila alat goal/todo tersedia, pakai sebelum menyentuh berkas dan tutup setelah selesai; bila
   tidak tersedia, catat sebagai batas.

---

## 6. Verifikasi & gate (hanya bila ada perubahan kode)

Jalankan tes fokus lebih dulu, lalu gate lengkap sekali di akhir dari `les-ko-lui/` dalam proses
PowerShell yang sama:

```powershell
$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
npm run test:sandbox -- src/__tests__/pinResetInvite.test.ts src/__tests__/financePipeline.test.ts src/__tests__/financePipelineAction.test.tsx
npx tsc -b
npx eslint .
npm run test:sandbox
npm run build
npm run check:docs
```

(Sesuaikan nama berkas fokus dengan berkas tes yang benar-benar disentuh/ditambah. E2E hanya bila
pemilik memberi izin sandbox penuh; setelah `npm run e2e` pulihkan PNG yang ikut dilacak git; bila
tidak, tulis "belum dijalankan".)

**Dokumen bila ada perubahan kode** (tanpa menomori ulang bagian): `PEKERJAAN.md` satu baris
riwayat 2026-12-28 untuk Batch 5, `SERAH-TERIMA.md` kepala + §4.29 + satu baris riwayat §6
(versi tetap 1.133.0). Bila hanya mencatat batasan F7-B, catat di `SERAH-TERIMA.md` bagian batas
tanpa nomor bagian baru bila tidak perlu.

---

## 7. Batas kejujuran yang wajib disebut

- Keputusan F12/F7 adalah keputusan pemilik; agen tidak boleh memilih sepihak, apalagi membuka
  berkas terlarang §3 tanpa pengecualian eksplisit.
- Temuan F12/F7 berasal dari audit statis 2026-12-28, bukan reproduksi runtime/browser.
- `npm run e2e` / `npm run e2e:uiux` belum dijalankan untuk Batch 4 (dan sesi ini kecuali
  diizinkan + dijalankan).
- Perilaku perangkat pemilik (PWA, kamera, unduhan, cetak, WhatsApp, kuota) serta rekonsiliasi data
  asli tetap di luar jangkauan mesin.
- Perubahan Batch 1–4 masih di working tree yang sama dan belum di-commit.

---

## 8. Format laporan akhir

1. **Keputusan pemilik** — opsi F12 dan F7 yang dipilih (atau "belum dijawab").
2. **Berkas & perubahan** — daftar berkas dan perilaku yang berubah (atau "tidak ada perubahan").
3. **Bukti tes** — nama tes baru/diubah dan hasilnya (bila ada perubahan).
4. **Gate** — perintah, exit code, jumlah tes/berkas, versi (bila ada perubahan).
5. **Belum terbukti** — daftar jujur (termasuk e2e, batasan yang dipilih).
6. **Status** — selesai / menunggu keputusan pemilik.
