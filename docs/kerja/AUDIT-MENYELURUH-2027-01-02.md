# AUDIT-MENYELURUH — 2027-01-02

> **Sekilas.** Jenis: laporan audit & catatan gelombang perbaikan. Status: potret 2027-01-02; keadaan bisa berubah sesudahnya.
> Untuk siapa: pemilik aplikasi, dan agen sesi berikutnya yang melanjutkan sisa pekerjaan.
> Baca kalau: ingin tahu temuan audit 10 dimensi (A–J), buktinya, keputusan yang sudah diambil, dan apa yang belum.
> **Bukan daftar pekerjaan.** Daftar kerja tetap [`PEKERJAAN.md`](PEKERJAAN.md); aturan tertinggi tetap [`ATURAN-AI.md`](ATURAN-AI.md).
> **Angka adalah potret bertanggal.** Versi dibaca dari `package.json`; jumlah tes dari keluaran `npm run test:sandbox`; bukti runtime ada di `.design-audit/audit/2027-01-02/`.

---

## 1. Ringkasan eksekutif

Audit read-only 10 dimensi selesai, 8 subagent paralel (A, B+C, D, E+G, F+J, H, I, red-team) dijalankan, temuan diverifikasi ulang di root, lalu gelombang perbaikan tanpa keputusan pemilik dan yang sudah diputuskan dikerjakan. **Tidak ada temuan Kritis yang terbukti.** Temuan paling berdampak:

1. **C-03 — Pemulihan titik waktu bisa menimpa invoice PAID** (`restoreCancelledInvoice`, `paymentRepo.ts`). Pemilik memilih **A: tolak penimpaan PAID kecuali identik**. Sudah diperbaiki + tes `invoiceRecovery.test.ts`.
2. **E-03 — Klik ganda Simpan Murid membuat dua baris murid.** Direproduksi di browser (2 baris) lalu diperbaiki dengan penjaga `savingRef`; penjaga e2e baru lulus.
3. **B-01 — Ringkasan hapus murid menghitung lebih sedikit daripada yang dihapus** (hanya sesi DONE dan follow-up aktif), melanggar D23. Diperbaiki menjadi semua sesi + semua follow-up.
4. **E-01 — Draf Catat Sesi per murid tidak ditawarkan dari pintu nav bawah.** Pemilik memilih **A: tawarkan draf terbaru berlabel murid**; sudah dibuat banner + tautan yang membuka scope aslinya.
5. **E-06 — Perubahan Pengaturan hilang tanpa peringatan saat pindah layar SPA.** Pemilik memilih **A**; sudah ada `useBlocker` + sheet Simpan/Buang/Batal.
6. **D-07 — Bilah Simpan Pengaturan tertutup bottom-nav saat menempel** (terbukti di browser; hit-test mengembalikan tombol nav). Diperbaiki + penjaga e2e.
7. **D-05 — Tombol utama 40 px (Catat Sesi) dan 36 px (Tambah Murid), di bawah keputusan 44 px.** Diperbaiki untuk tombol yang terukur + penjaga e2e.
8. **D-01/D-02/D-03/D-04 — Kontras & fokus gagal WCAG** (sumbu grafik 2,49–2,60:1, placeholder ±3,3:1, label Rincian Les 2,54:1, fokus input ±1,2:1). Diperbaiki atas izin pemilik + penjaga e2e/sumber.
9. **J-01/I-02 — Konflik CI (selesai 2027-01-03):** `.github/workflows/ci.yml` aktif, sedangkan `ATURAN-AI` §4.2 lama menyatakan CI tidak diaktifkan; SERAH §4.34 mencatat izin pemilik 2026-12-29. Pemilik memilih **B**: CI tetap aktif dan izin 2026-12-29 dicatat sebagai **K29** di `ATURAN-AI` §4.18; workflow tidak diubah. Tagihan GitHub tetap perlu dibereskan pemilik agar run tidak gagal.
10. **D-06 — Enam dialog non-konfirmasi** (Changelog, QuickExpense, ScheduleEdit, SessionNoteEdit, SessionDetail, Invoice) belum punya Escape/focus trap/pemulihan fokus. **Belum diperbaiki** (di luar izin yang diberikan).

**Keputusan paling mendesak sesudah 2027-01-03:** (1) perlakuan enam dialog aksesibilitas (rekomendasi migrasi ke `Sheet`/`Modal`); (2) kebijakan tipografi <12 px; (3) precache font (menyentuh `vite.config.ts`, kini ada izin terbatas K29 untuk precache/ikon). CI sudah diputuskan 2027-01-03 (K29).

---

## 2. Cakupan & metode

- **Baseline diverifikasi 2027-01-02:** `package.json` v1.140.1; `git status -sb` bersih; HEAD `25e12da` (di atas `ca38ac2`); skema Dexie v16; `.design-audit-suite.json` 152 berkas / 2.034 tes; suite dijalankan ulang di awal **152 berkas / 2.034 tes lulus, 102,20 dtk**; `npx tsc -b` 0; `npx eslint .` 0; `npm run check:docs` 0 pelanggaran (45 butir, ✅44, ⏭1; 80 md; 349 tautan).
- **Subagent baca-saja (8):** A arsitektur/kode; B+C data/IndexedDB/uang/tagihan; D UI/UX & aksesibilitas; E+G alur pengguna & pengujian; F+J keamanan/dependensi/toolchain; H performa/PWA/offline; I dokumentasi/kontrak; RT red-team/koreksi silang. Setiap subagent dilarang menulis berkas/git/browser; root memverifikasi ulang temuan dengan membaca baris, menjalankan tes fokus, dan probe Playwright.
- **Yang diperiksa di root:** baris kode yang dirujuk, tes fokus (`invoiceRecovery`, `studentDelete`, `captureDraftRepo`, `sessionCostPatch`, `deadBillingText`, `a11ySourceGuard`, dll.), 154 berkas tes unit penuh pada gate akhir, build/PWA, eslint, check:docs, `npm audit` (dicatat subagent), Playwright fokus (6 tes baru × chromium + mobile), `e2e:uiux` 72 tes, probe pengukuran UI 390×640 dan 320×640.
- **Yang tidak diperiksa:** perangkat pemilik (kamera, unduhan, cetak, WhatsApp, PWA terpasang, kuota nyata, Google Drive asli), dashboard Vercel/Google Cloud, data asli, rahasia, Lighthouse/CPU profiling, seluruh 24+ berkas spec e2e (full e2e tidak dijalankan pada gelombang ini), platform iOS, safe-area nyata. Suite penuh sudah dijalankan, tetapi seluruh e2e/e2e-pwa tidak.
- **Alat:** read/grep/glob, PowerShell 5.1 (jalur LF, berkas UTF-8), Node, Vitest 4.1.12, Playwright 1.61.1, Vite 8.4.6. Tidak ada pustaka baru.

---

## 3. Temuan utama (format §5 ringkas)

Keparahan mengikuti rubrik prompt: **Kritis** = kehilangan/kerusakan data, uang salah, alur inti buntu, rahasia bocor, laporan final berubah diam-diam; **Mayor** = alur inti terganggu, pelanggaran keputusan pemilik, WCAG menghalangi, crash layar, build gagal, inkonsistensi terlihat; **Minor** = inkonsistensi tampilan/teks, kode sulit dirawat, dokumentasi tidak akurat; **Catatan** = saran tanpa cacat terbukti.

| ID | Dim | Keparahan | Lokasi | Bukti | Dampak | Melanggar keputusan? | Jenis keputusan | Usulan/perbaikan | Uji/penjaga | Risiko & usaha | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **C-03** | C/F | Mayor | `src/db/repos/paymentRepo.ts:1381-1418`; `src/screens/payments/useInvoiceRecovery.ts:248-289` | `existingPayment` tidak dicek statusnya; `db.payments.put(payment)` menimpa baris PAID; tes lama hanya menimpa UNPAID | Uang lunas bisa kembali UNPAID lewat titik pemulihan, kas berubah | **Belum pasti** — M3 "uang lunas tidak bisa diubah" vs fitur pemulihan sadar | Uang | Tolak PAID (kecuali identik) + pesan jelas | Tes PAID baru di `invoiceRecovery.test.ts`; mutasi membuktikan | Rendah | **Diperbaiki** |
| **E-03** | E | Mayor | `src/components/StudentForm.tsx:139-210,590`; `src/hooks/useStudentEditor.ts:37-49` | Dua klik dalam satu task JS menghasilkan 2 baris murid (probe `ui-probe2.json`) | Data murid ganda; sesi/tagihan terpecah | Tidak | Data | `savingRef` + tombol `disabled` | `e2e/student-double-submit.spec.ts`; sebelum perbaikan 2 baris | Rendah | **Diperbaiki** |
| **B-01** | B | Mayor | `src/db/repos/studentRepo.ts:218-240`; `src/components/StudentActionsSheet.tsx:171-188` | `listSessionsByStudent` hanya DONE; `deleteStudent` menghapus semua sesi; `listPendingFollowUps` hanya pending; `deleteStudent` menghapus semua follow-up | Dialog hapus murid menyebut jumlah lebih kecil dari yang benar-benar dihapus | **Ya — D23** | Data | Hitung semua sesi/follow-up; label "follow-up" | Tes baru di `studentDelete.test.ts` | Rendah | **Diperbaiki** |
| **E-01** | E | Minor | `src/screens/CaptureSession.tsx:191`; `src/screens/captureSession/useCaptureDraft.ts:48-77`; `src/components/BottomNav.tsx:89` | Draf scope `student:<id>` ada di IndexedDB; membuka `/capture` via nav (scope `new`) tidak menampilkannya (`ui-probe.json`); baru muncul setelah murid yang sama dipilih | Draf tidak tampak hilang; tutor mengisi ulang | Tidak (tidak ada keputusan eksplisit soal scope) | Perilaku | Tawarkan draf terbaru berlabel murid + tautan ke scope aslinya | `e2e/capture-draft-offer.spec.ts` | Rendah–sedang | **Diperbaiki** |
| **E-06** | E | Mayor | `src/screens/Settings.tsx:183-214` (dulu); `src/components/BottomNav.tsx` | `beforeunload` tidak menangkap navigasi SPA; nav bawah tetap tampil; e2e baru membuktikan data hilang tanpa peringatan | Edit profil/tarif/AI hilang tanpa kabar | Tidak eksplisit; melanggar semangat G3-09 butir 2 | Perilaku/data | `useBlocker` + sheet Simpan/Buang/Batal | `e2e/settings-unsaved-guard.spec.ts` | Sedang | **Diperbaiki** (keputusan pemilik 2027-01-02) |
| **D-07** | D | Mayor | `src/screens/settings/SettingsSaveBar.tsx:44-47`; `src/components/BottomNav.tsx:70` | `sticky bottom-0`, z-auto di belakang nav z-50; probe: hit-test di scroll 35% mengembalikan `button "Catat sesi"` / `div` nav; setelah offset, tombol "Simpan Pengaturan" kena | Tombol Simpan tidak bisa diklik saat menempel | Melanggar maksud PK-009 butir 1 | Tampilan/perilaku | offset `bottom: var(--bottom-nav-h)` | `e2e/settings-unsaved-guard.spec.ts` | Rendah | **Diperbaiki** |
| **D-05** | D | Mayor | `src/screens/CaptureSession.tsx:1815-1824`; `src/screens/Students.tsx:316-322` | Tinggi terukur 40 px ("Lanjut →"/"Simpan Sesi") dan 36 px ("Tambah Murid"); `under44` dihitung tapi tak diassert | Target sentuh di bawah keputusan 44 px | **Ya — §4.2** | Tampilan | `min-h-[44px]` pada tombol aksi utama yang terukur | `e2e/a11y-audit-2027.spec.ts` | Rendah | **Diperbaiki** (tombol terukur; lainnya belum diaudit satu per satu) |
| **D-04** | D | Mayor | `src/index.css:232-239,253-257` | `.input:focus` mematikan outline, ring 15% biru ≈1,23:1, border transparan; spesifisitas mengalahkan `:focus-visible` | Fokus keyboard praktis tak terlihat (WCAG 2.4.7) | Tidak (melanggar ambang prompt/DoD) | Tampilan | outline solid `var(--brand-solid)`, hapus `outline:none` | `e2e/a11y-audit-2027.spec.ts` | Rendah | **Diperbaiki** |
| **D-01** | D | Mayor | `src/components/charts/BarChart.tsx:163,218`; `LineChart.tsx:142,177,231`; `ChangelogModal.tsx:54,57` | `fill="var(--border-strong)"` = 2,49–2,60:1; `opacity-80` putih di brand = 3,91:1; guard lama hanya membaca `color`, bukan `fill`/opacity | Label grafik & header changelog gagal AA | Tidak | Tampilan | `fill="var(--ink-muted)"`; hapus `opacity-80` | `e2e/a11y-audit-2027.spec.ts` (SVG text) + `a11ySourceGuard.test.ts` | Rendah | **Diperbaiki** |
| **D-02** | D | Mayor | `src/index.css` (tidak ada override); Tailwind preflight `::placeholder` 50% currentcolor | placeholder ±3,3:1 pada 14 px, 70 kolom | Petunjuk input gagal WCAG AA | Tidak | Tampilan | `::placeholder { color: var(--ink-muted); opacity: 1 }` | `e2e/a11y-audit-2027.spec.ts` | Rendah | **Diperbaiki** |
| **D-03** | D | Mayor | `src/screens/payments/InvoiceModal.tsx:186,235,248,262,354,438` (dulu `#9ca3af`) | Label "KETERANGAN"/"BIAYA LES" 10–11 px `#9ca3af` = 2,54:1; PDF-nya sudah memakai `#4b5563` | Dokumen orang tua sulit dibaca | Tidak (D19 soal istilah, bukan warna) | Tampilan | Ganti seluruh `#9ca3af` di modal ke `#4b5563` | `a11ySourceGuard.test.ts` | Rendah | **Diperbaiki** (ukuran 10–11 px tetap; lihat D-08) |
| **C-01** | C | Minor | `src/screens/payments/ManualInvoiceForm.tsx:34`; `docs/01-PANDUAN-TAGIHAN.md:25,43,76,90` | Label "(di luar tutup bulan)"; panduan mengajarkan Tutup Bulan/Tutup Buku/laporan susulan; tidak ada produsen | Tutor diarahkan ke alur yang tidak ada | **Ya — K9** | Teks | Label "(tanpa laporan)"; panduan ditulis ulang ke jalur nyata | `deadBillingText.test.ts` | Rendah | **Diperbaiki** |
| **B-02** | B | Minor | `src/db/repos/captureDraftRepo.ts:24-41`; `db.ts` indeks `scopeKey` non-unik | Hanya cek revisi per `draftId`; dua tab bisa membuat dua draftId untuk scope sama; `.first()` memilih satu | Draf lain tak terjangkau (multi-tab) | Tidak | Data | Tolak draftId lain untuk scope yang sama saat revisi 0 | Tes baru di `captureDraftRepo.test.ts` | Rendah | **Diperbaiki** |
| **A-04** | A/C | Minor | `src/screens/studentDetail/SessionNoteEditModal.tsx:99`; `sessionCostPatch.ts:62-73` | `costOverride: 0` (D20 = otomatis) ditampilkan "0" dan dianggap manual; simpan catatan memicu `{cost:0,costOverride:null}` → hitung ulang | Perubahan nominal diam-diam pada data lama override 0 | **Ya — D20** (0 = otomatis) | Uang | `biayaTeksAwal()` + `manualSessionCost()` | `sessionCostPatch.test.ts` | Rendah | **Diperbaiki** |
| **B-03** | B | Minor | `src/screens/captureSession/useCaptureDraft.ts:84-113,166-169`; `sessionRepo.ts:188-205` | `write()` menelan galat, `flush()` resolve; `saveCloseoutDraft` lalu melempar "Draf berubah…" bila baris belum ada/revisi beda; transaksi rollback | Sesi gagal disimpan dengan pesan menyesatkan saat autosave gagal | Tidak | Data/perilaku | Opsi: `flush()` melempar galat nyata, atau closeout tidak bergantung draf autosave | Perlu tes kegagalan tulis | Rendah–sedang | **Belum** |
| **D-06** | D | Mayor | `ChangelogModal.tsx:47`; `QuickExpenseModal.tsx:69`; `ScheduleEditModal.tsx:73`; `SessionNoteEditModal.tsx:207`; `SessionDetailModal.tsx:170`; `InvoiceModal.tsx:110` | `role="dialog" aria-modal` tanpa Escape/focus trap/restore; hanya `Sheet` & `Modal` yang menangani | Pengguna keyboard bisa keluar dialog / tak bisa menutup dengan Escape | Tidak (keputusan §4.1 hanya mewajibkan dialog konfirmasi internal) | Perilaku | Migrasi ke `Sheet`/`Modal` atau hook fokus bersama | e2e per dialog | Sedang | **Belum** |
| **J-01 / I-02** | J/I | Mayor | `.github/workflows/ci.yml:1-62`; `ATURAN-AI.md:128`; `SERAH-TERIMA.md:697` | Workflow terpicu push/PR; ATURAN-AI §4.2 lama "Tidak diaktifkan"; SERAH §4.34 mencatat izin 2026-12-29, belum ada di §4; run gagal karena billing GitHub | Kontrak vs repo bertentangan; sesi berikutnya bisa salah menilai | Tidak lagi (K29) | Proses/config | **Diputuskan 2027-01-03: B — CI tetap aktif, izin dicatat di §4.18 (K29); workflow tidak diubah** | Tinjauan; tidak ada penjaga CI | Rendah (dokumen) | **Selesai (dokumen)** |
| **D-08** | D | Minor | 23 baris di 15 berkas (mis. `BackupProgressBar.tsx:106-117`, `AiPricingModal.tsx:179`, `InvoiceModal.tsx`) | Banyak teks 10–11 px di luar pengecualian sumbu; `text-xs` 925 baris, `text-sm` 430 baris | Teks kecil/hierarki tidak konsisten | Tidak | Tampilan | Putuskan skala tipografi atau naikkan <12 px | Belum | Sedang–besar | **Belum** |
| **D-09** | D | Minor | `components/ui/*`; dua `EmptyState` (`components/EmptyState.tsx` vs `ui/EmptyState.tsx`) | radius/bayangan token nyaris tak dipakai (28 vs 293 `rounded-xl`), dua EmptyState API berbeda | Inkonsistensi bertahap | Tidak | Tampilan | Konsolidasi komponen/token | — | Sedang | **Belum** |
| **D-10** | D | Minor (inferensi) | `BottomNav.tsx:70`; `index.css:141,184` | `height: 64px` + padding safe-area dalam border-box; offset lain menambah safe-area lagi | Di iPhone ber-inset, konten nav menyusut | Tidak | Tampilan | Pisahkan tinggi konten dan inset | Perangkat pemilik | Sedang | **Belum** |
| **E-04** | E | Minor | `CaptureSession.tsx:326-340,478-492,537-538,1030-1045` | `?scheduleId=` ke sesi DONE/hilang tidak dicek di awal; "Coba lagi" mengulang kegagalan permanen | Langkah buntu | Tidak | Perilaku | Validasi status + tombol keluar; non-retryable tanpa retry | Tes/e2e | Rendah | **Belum** |
| **E-05** | E | Minor | `components/Modal.tsx:42-59`; tidak ada `popstate`/history di src | Tombol kembali Android menavigasi, bukan menutup modal | Isian dalam sheet bisa hilang | Tidak | Perilaku | Hook `useBackClose` untuk modal | e2e `goBack` | Sedang | **Belum** |
| **B-04** | B | Minor | `sessionRepo.ts:334-350,428` | Penjaga laporan final `updateSession` membaca di luar transaksi tulis; finalisasi tab lain bisa menyela | Sesi bisa berubah setelah final (jendela sempit) | Melanggar tujuan D6 | Data | Bungkus cek+tulis dalam transaksi | Tes dua koneksi/sumber | Sedang | **Belum** |
| **B-05** | B | Minor | `backup.ts:637-645,13-17`; `BackupSection.tsx:145-148` | Restore membersihkan `captureDrafts`; tidak ikut pre-restore; teks tidak menyebut | Draf Catat Sesi hilang permanen saat restore | Tidak (perilaku disengaja, tanpa peringatan) | Data | Peringatan / sertakan di pre-restore | Tes restore | Rendah–sedang | **Belum — perlu keputusan** |
| **F-01** | F | Minor | `api/drive/token.js:26-36`; `docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md:80-84` | Rate limit per instance, entri pertama `x-forwarded-for`; dokumen bilang "per IP" | Klaim lebih kuat dari kenyataan; lapis kedua lemah | Tidak | Keamanan | Rate limit durable atau IP platform | Tes handler | Sedang | **Belum** |
| **F-02** | F | Minor | `src/lib/passphrase.ts:13-27,56-60`; `src/lib/crypto.ts:7` | `MIN_PASS=8`; Generate 6 kata dari 30 ≈29 bit; backup memuat data murid + API key terenkripsi | Entropi kata sandi backup rendah | Tidak | Data/keamanan | Naikkan kata/minimum; jujurkan label | Tes jumlah kata | Rendah | **Belum — perlu keputusan** |
| **F-03 / H-08** | F/H | Minor | `driveBackup.ts:96,168-181,187-201` | Fetch relay/Drive & XHR unggah tanpa `AbortController`/`xhr.timeout` | UI bisa "sibuk" tanpa batas pada jaringan macet | Tidak | Perilaku | Timeout + pesan jelas | Tes fetch tiruan | Rendah–sedang | **Belum** |
| **J-02** | J | Minor | `package-lock.json:3,9` | Lock versi 1.137.0 vs package 1.140.1 | Metadata lock basi; `npm ci` tetap benar | Tidak | Lainnya | Sertakan lock di proses rilis / check-version-sync | — | Sangat rendah | **Belum** |
| **J-03** | J | Minor | `scripts/check-version-sync.mjs`; `ATURAN-AI.md:335` | Penjaga versi ada di `npm run build` walau §6 menyebut butuh keputusan; izin 2026-12-29 ada di SERAH | Kontrak tidak mencatat otoritas penjaga | Tidak | Proses | Catat izin di §4 / putuskan | — | Rendah | **Belum** |
| **J-04** | J | Minor | `eslint.config.js:9-11`; `tsconfig.node.json:23` | Lint/typecheck hanya TS/TSX; `api/*.js` dan `scripts/*.mjs` tidak dilint | Regresi relay/skrip lolos | Tidak | Lainnya | Perluas konfigurasi | eslint | Kecil–sedang | **Belum** |
| **J-06** | J | Minor | `scripts/verify-production-build.mjs:29-38` | 8 pola rahasia tanpa `sk-…`; nilai env hanya diperiksa bila tersedia | API key DeepSeek di bundel tak tertangkap | Tidak | Keamanan | Tambah pola `sk-` + pengecualian | Mutasi build | Rendah | **Belum** |
| **H-01** | H | Minor | `src/components/ChangelogModal.tsx:2`; `src/lib/version.ts`; entry chunk | Seluruh CHANGELOG 145 entri (±73,5 kB gzip) di entry; entry 732,6 kB/233,9 kB gzip | Muat awal lebih berat | Tidak | Performa | Pisahkan CHANGELOG secara lazy | Anggaran entry | Rendah–sedang | **Belum** |
| **H-02** | H | Minor | `src/App.tsx:334`; `PinResetInvite.tsx:4`; `useSettingsQuery.ts` | Dexie + lapisan DB (±50 kB gzip) masuk entry lewat banner reset | Muat awal lebih berat | Tidak | Performa | Lazy `PinResetInvite` / cek localStorage dulu | Anggaran entry | Rendah | **Belum** |
| **H-03** | H | Minor | `vite.config.ts:74-80`; `dist/sw.js` | Precache 142 entri 4,42 MB; 84 font 1,60 MB (1,13 MB subset non-Latin + 0,87 MB woff) | Instalasi SW pertama berat | Tidak; `vite.config.ts` dilarang §3 | Performa | Impor subset latin; globIgnores | Anggaran precache | Sedang; butuh izin | **Belum** |
| **H-04** | H | Minor | `TagihanTab.tsx:398-403`; `paymentRepo.ts:1104-1106` | N+1: tiap tagihan batal memicu pemindaian penuh audit payment | Lambat seiring data batal/audit | Tidak | Performa | Satu query audit untuk semua paymentId | Ukur dulu | Rendah–sedang | **Belum** |
| **H-05** | H | Minor | `src/screens/home/Home.tsx:51-66,95` | 12 `useLiveQuery`; siswa ganda, jendela sesi tumpang-tindih, `listPayments()` penuh | Beban Beranda tiap perubahan | Tidak | Performa | Gabungkan query; agregat terindeks | Benchmark | Rendah–sedang | **Belum** |
| **H-09** | H | Minor | `vite.config.ts:27-68`; `dist/manifest.webmanifest` | Manifest `"lang":"en"` pada `<html lang="id">` | Metadata PWA tidak sesuai | Tidak; butuh izin vite.config | Lainnya | `lang: "id"` | verify-build | Sangat rendah | **Belum** |
| **I-06** | I | Minor | `ATURAN-AI.md:143,252,268,279`; `PEKERJAAN.md:397,399`; `SERAH-TERIMA.md:20,22` | D5 "tidak lagi belum diverifikasi" vs K12/K21 "tetap belum" vs K25 "verifikasi tingkat daftar mapel/unit" | Status D5 ambigu | Tidak | Lainnya | Samakan rumusan K25 | — | Rendah | **Belum** |
| **I-07** | I | Minor (dibantah) | `SERAH-TERIMA.md:741`; `.design-audit/audit/2027-01-02/` | Delapan berkas bukti §4.38 **ada** di `.design-audit/audit/2027-01-02/` (akar workspace), timestamp 20:22–20:27; subagent I mencarinya di `.design-audit` dalam repo (jalur salah) | Klaim bukti bisa diverifikasi ulang | Tidak | Lainnya | Tidak perlu perbaikan; catat koreksi jalur | — | — | **Dibantah** |
| **G-07** | G | Minor | `nativeDialogs.test.ts:53`; `studentSinglePath.test.ts:29`; `moneyGate.test.ts:58-71` | Guard sumber lolos untuk alias/impor (`window.confirm`, `repo.deleteStudent`, `formatRupiah as rp`); dibuktikan in-memory | Guard bisa hijau palsu | Tidak | Lainnya | Perketat regex/deteksi impor | Mutasi | Rendah | **Belum** |
| **G-08** | G | Minor | `dexieGuard.test.ts:43-46` | `TABLE_NAMES` hardcoded 12; tidak ada tes jumlah tabel skema vs daftar | Tabel baru di transaksi tak terlihat guard | Tidak | Lainnya | Turunkan daftar dari skema | Tes | Rendah | **Belum** |
| **G-09** | G | Catatan | `e2e-uiux/uiux-metrics.spec.ts:209-232,437-453` | Guard 9 layar, tetapi `under44`/`tiny`/`trunc` dicatat tanpa diassert; 320 px tidak diukur; modal & langkah 2–6 tidak diukur | Regresi aksesibilitas bisa lolos | Tidak | Lainnya | Perluas guard atau catat batas | — | Sedang | **Sebagian** (penjaga baru terpisah ditambah; guard lama tidak diubah) |

### Temuan minor/catatan lain (tanpa tabel penuh)

- **A-01 (Minor):** `src/lib` bukan murni — 10 berkas `lib` mengimpor `db`/`repos`, 5 mengimpor UI/template (`studentCockpit.ts` → `screens/...`; `sessionTemplates.ts` → icons). Tidak ada siklus runtime (305 berkas, 0 SCC). Dampak: isolasi unit & arah impor.
- **A-02 (Minor):** `deadlineInfo()` di `src/lib/projectTypes.ts:189` memakai `new Date().toISOString()` (UTC) sebagai default; pukul 00.00–07.00 WIB label tenggat mundur satu hari. Pemanggil produksi `IaEeTracker.tsx:281`.
- **A-03 (Minor):** ukuran pasca-audit (sebelum perubahan) `CaptureSession.tsx` 1.912, `MonthlyReport.tsx` 1.550, `TagihanTab.tsx` 1.259, `StudentDetail.tsx` 725, `paymentRepo.ts` 1.899, `sessionRepo.ts` 1.202. Target dokumen ≤1.900/≤1.500/≤800/≤700 terlampaui (kecuali Settings 700 pas). Bukan syarat selesai; catatan perawatan.
- **A-05 (Catatan):** 25 ekspor mati (8 ikon, estimator AI, helper laporan, dsb.).
- **A-06 (Minor):** aturan cakupan `session_count` tersalin 3× (`reportRepo.ts:162-164`, `reportAvailability.ts:307-314`, `MonthlyReport.tsx:371-372`) + helper `blocksSiblingScopeOf` mati.
- **A-07 (Minor):** pesan galat Inggris di repo bisa tampil mentah (`Only scheduled sessions can be cancelled`, `Student not found`, `Manual payment already exists…`).
- **A-08 (Catatan):** `logAudit`/`catatPanggilanAi` menelan galat (console.warn); `useAiAction` punya promise tanpa `.catch`.
- **B-06 (Catatan, DEV):** `seedDummy(true)` tidak membersihkan `captureDrafts`/`studyNotes`/`auditLog`; yatim setelah UUID baru.
- **C-02 (Catatan):** `toneForPayment` memakai tanggal lokal perangkat via `invoicePresentation.ts:46-48`; K10 meminta pemanggil UI mengirim `todayWIB()`. Berkas itu terlarang §3.
- **F-04 (Catatan):** tidak ada batas ukuran berkas restore sebelum `arrayBuffer()`; validasi isinya kuat.
- **F-05 (Catatan):** endpoint publik kurs/harga tanpa rate limit; 502 kurs memuat detail pesan upstream.
- **F-06 (Catatan risiko diterima):** `leskolui_drive_pass` & `leskolui_relay_secret` plaintext di localStorage (F12-A dihormati), lockout PIN dapat dihapus, hash PIN legacy dipertahankan. PIN = gerbang tampilan, bukan enkripsi DB.
- **H-06/H-07/H-10/H-11/H-12 (Catatan):** layar Uang memindai beberapa tabel penuh; `listAllUpcomingScheduled` 2.197 ms di data uji (200 murid/2.000 sesi; batas tes 10.000 ms); dua efek Layout tanpa dependensi; dua `useRegisterSW` aktif; `auditLog` tanpa retensi.
- **J-05/J-07 (Catatan):** `autoprefixer` + `postcss` tidak terpakai; `playwright.probe.config.ts` (diabaikan git) tertinggal di akar; `leskolui-data-2026-08-23.csv` dilindungi P5 — jangan dihapus.
- **E-02 (dibantah):** klik ganda Simpan Sesi **tidak** membuat dua sesi; transaksi kedua rollback karena revisi draf sudah naik (`ui-probe3.json`: 1 sesi). Kandidat ditolak; tetap dicatat sebagai kebutuhan kunci re-entransi agar tidak memunculkan galat palsu.
- **G-04 (risiko):** seed dummy memakai tanggal tetap 2026; 10 spec bergantung; full e2e tidak dijalankan sehingga dampak 2027 belum diuji.
- **G-05 (risiko):** alur inti (wizard enam langkah, CRUD murid, update PWA, error boundary) belum punya e2e perilaku penuh; 19 dari 61 definisi e2e adalah generator tangkapan layar.
- **RT-16 (Catatan):** `dexieGuard` dapat dengan cepat basi bila tabel baru ditambah; lihat G-08.
- **RT-19 (Catatan laten):** `upsertReport` tidak memeriksa PAID / menolak transisi final→draft di lapisan repo; tidak ada pemanggil UI saat ini; `unlockReport` yang menjaga.

---

## 4. Verifikasi & bukti per temuan utama

Semua perintah dijalankan dari `les-ko-lui/`. Bukti lengkap ada di `.design-audit/audit/2027-01-02/` (gitignored).

### 4.1 C-03 — PAID tidak boleh ditimpa titik pemulihan

- Sebelum: `restoreCancelledInvoice` memanggil `db.payments.put(payment)` tanpa memeriksa `existingPayment.status` (`paymentRepo.ts:1381-1418`).
- Sesudah: guard setelah G9 (identik → no-op) menolak bila `existingPayment.status === "PAID"`, dengan pesan yang menyebut uang sudah diterima.
- Tes baru: `invoiceRecovery.test.ts` — buat tagihan manual, batalkan, pulihkan (UNPAID), `markPaymentTransferredById`, lalu pulihkan titik lama → ditolak; status tetap PAID, nominal dan `paidAt` tidak berubah. Tes fokus 5 berkas/61 tes lulus.
- Keputusan pemilik 2027-01-02: **A (tolak)**.

### 4.2 E-03 — klik ganda Simpan Murid

- Reproduksi sebelum perbaikan: `.design-audit/audit/2027-01-02/ui-probe2.json` — dua klik sinkron pada tombol Simpan menghasilkan dua murid `Audit Dobel Sinkron` (2 id). `ui-probe.json` dengan `dblclick` Playwright tidak menggandakan karena tulisan IndexedDB selesai lebih cepat; uji memakai dua klik dalam satu task untuk meniru perangkat lambat.
- Sesudah: `StudentForm` mengunci dengan `savingRef` + `saving` sebelum `onSave`; tombol `disabled` dan berlabel "Menyimpan...".
- Penjaga: `e2e/student-double-submit.spec.ts` (menghitung baris IndexedDB; lulus pada chromium; sebelum perbaikan akan membaca 2).

### 4.3 B-01 — ringkasan hapus murid

- Sebelum: `studentDeleteSummary` memakai `listSessionsByStudent` (hanya DONE) dan `listPendingFollowUps` (hanya belum selesai), padahal `deleteStudent` menghapus semua.
- Sesudah: `db.sessions.where({studentId}).count()` dan `db.followUps.where({studentId}).count()`; label "follow-up aktif" → "follow-up".
- Penjaga: tes baru di `studentDelete.test.ts` membuat DONE + SCHEDULED + dua follow-up (satu selesai), menuntut `sessions=2`, `followUps=2`, lalu setelah hapus semuanya 0.

### 4.4 E-01 & E-06 — draf lintas pintu dan perubahan Pengaturan

- E-01: `getLatestCaptureDraft()` baru (sortir `updatedAt`), banner di `/capture` hanya saat scope `new`, form kosong, dan belum ditutup; tombol **Buka draf** melakukan muat penuh ke `/capture?studentId=…`/`?scheduleId=…` agar state `studentId`/scope diinisialisasi ulang dengan benar. Sebelumnya `navigate` pada rute yang sama tidak memperbarui `studentId` (temuan yang muncul saat menulis penjaga).
- E-06: `useBlocker` di `Settings.tsx` dipanggil sebelum gerbang `settingsView` (aturan hook), memakai `dirty && !saving`; `SettingsUnsavedSheet` tiga pilihan: **Simpan & lanjut**, **Buang perubahan & lanjut**, **Batal**. `handleSave` kini mengembalikan boolean; save bar tetap `role=status`.
- Penjaga: `e2e/capture-draft-offer.spec.ts` dan `e2e/settings-unsaved-guard.spec.ts` (keduanya lulus chromium; tidak menyentuh data asli; profil e2e bersih).

### 4.5 D-07 / D-05 / D-04 / D-02 / D-01 / D-03 — aksesibilitas

- D-07: `SettingsSaveBar` mendapat `bottom: var(--bottom-nav-h)`; probe sebelum: pada scroll 35% hit-test mengembalikan `button "Catat sesi"`/`div` nav; sesudah: tombol "Simpan Pengaturan" di dalam bilah. Penjaga e2e yang sama dengan E-06.
- D-05: `min-h-[44px]` pada tombol kembali/lewati/simpan langkah 5/lanjut di bilah aksi Catat Sesi dan tombol Tambah Murid; penjaga mengukur `boundingBox().height ≥ 44`.
- D-04/D-02: global `:focus-visible` memakai outline 3 px `var(--brand-solid)` (bukan 35% biru); `.input:focus` tidak lagi `outline:none`/border transparan; `::placeholder` memakai `var(--ink-muted)`.
- D-01/D-03: sumbu grafik `fill="var(--ink-muted)"`; `ChangelogModal` tanpa `opacity-80`; seluruh `#9ca3af` di `InvoiceModal` → `#4b5563`.
- Pengukuran e2e (`a11y-audit-2027.spec.ts`): placeholder ≥4.5, outline solid 3 px, seluruh teks SVG di `/payments?tab=ringkasan` ≥4.5, tombol ≥44 px.
- Sebelum (audit-d, metode canvas/OKLCH): placeholder 3,38/3,35/3,29; sumbu 2,60/2,49; `#9ca3af` 2,54; fokus 1,23/1,68; changelog 3,91 — semua di atas ambang gagal.
- Batas: ukuran teks 10–11 px di InvoiceModal/panel lain **tidak** diubah (D-08); guard `e2e-uiux` lama tidak diubah dan belum mengassert `under44`/`tiny`.

### 4.6 J-01 / I-02 — CI

- Bukti: `.github/workflows/ci.yml` (62 baris) `on: push/pull_request` main/master; dua job; `ATURAN-AI.md:128` "Tidak diaktifkan"; `SERAH-TERIMA.md:697` mencatat CI "sudah aktif sejak lama" dan run gagal karena `account is locked due to a billing issue`; commit `44185c3` (v1.138.0) menambah langkah CI; SERAH §4.34 baris 693 mencatat "izin menambah penjaga + CI".
- Putusan root: bukan aktivasi tanpa izin; tetapi **kontrak tidak sinkron**. Tidak ada perubahan workflow. **2027-01-03:** pemilik memilih B; izin 2026-12-29 dicatat sebagai **K29** di `ATURAN-AI` §4.18, baris §4.2 diperbarui menjadi "Aktif", dan §3 diberi pengecualian terbatas. Workflow tidak diubah.

### 4.7 Temuan lain yang belum diperbaiki

- **D-06** dialog Escape/trap; **D-08** skala tipografi; **D-09** token/komponen; **D-10** safe-area; **B-03** autosave; **B-04** race final; **B-05** restore draf; **E-04/E-05**; **F-01/F-02/F-03**; **H-01/H-02/H-03/H-04/H-05/H-09**; **J-02/J-03/J-04/J-06**; **G-07/G-08/G-09**; **I-06**.
- Semua usulan di atas memiliki lokasi; yang belum diverifikasi runtime ditandai "inferensi" di tabel/teks.

---

## 5. Pengukuran (2027-01-02)

| Ukuran | Nilai | Perintah / sumber |
|---|---|---|
| Versi | 1.140.1 | `node -p "require('./package.json').version"` |
| Skema Dexie | v16 (versi tertinggi) | `src/db/db.ts` |
| Suite baseline | 152 berkas / 2.034 tes, 0 gagal, 102,20 dtk | `npm run test:sandbox` (awal) |
| Suite setelah perbaikan | **154 berkas / 2.044 tes, 0 gagal, 65,12 dtk** | `npm run test:sandbox` (gate gelombang) |
| Typecheck | exit 0 | `npx tsc -b` |
| Build | 137 berkas; 4,39 MB mentah / 2,43 MB gzip; terbesar 234,2 kB gzip; precache 142 entri 4.321,71 KiB; secret scan 58 berkas; versi sinkron | `npm run build` |
| Lint | exit 0 | `npx eslint .` |
| check:docs | 45 butir · ✅44 · ⏭1; **81 md; 357 tautan; 0 rusak** (sesudah laporan ini) | `npm run check:docs` |
| npm audit | 0 critical, 0 high, 4 moderate (rantai build/PWA; mirror default 404, pakai registry npmjs) | `npm audit --json --registry=https://registry.npmjs.org` (subagent FJ) |
| Ukuran 5 berkas besar | CaptureSession 1.912; MonthlyReport 1.550; TagihanTab 1.259; StudentDetail 725; Settings 700 | `npm run measure loc` (awal) |
| Data besar | `listAllUpcomingScheduled` 2.197 ms; `listBillableSessionsForMonth` 89 ms; `getCashSummary` 30 ms; tes 4/4, 6,95 dtk | `largeDataset.test.ts` (subagent H) |
| Bundle entry | 732.623 B / 233.897 B gzip; CHANGELOG 145 judul ±73,5 kB gzip; Dexie ±50 kB gzip di entry | analisis `dist` (subagent H) |
| UI scan 390×640 & 320×640 | tidak ada overflow horizontal dokumen (`scrollWidth == clientWidth`); `under44` 2–54; `tiny` 0–11; `contrast` 0 (guard lama) | `ui-audit.mjs` (root) |
| E2E fokus baru | **12 eksekusi (6 tes × 2 proyek) lulus**; e2e-uiux **72 lulus** (chromium 36 + mobile 36, dua run); e2e/e2e:pwa penuh tidak dijalankan | `npx playwright test ... --project=chromium` lalu `--project=mobile`; `npm run e2e:uiux` |

---

## 6. Peta keputusan pemilik

### Sudah diputuskan dan dijalankan (2027-01-02/03)

| Kode | Pertanyaan | Pilihan pemilik | Status |
|---|---|---|---|
| A-2027-1 | Titik pemulihan menimpa invoice PAID | **A. Tolak (kecuali identik)** | Diperbaiki + tes |
| A-2027-2 | Perbaikan aksesibilitas (kontras/fokus/44 px/bilah simpan) | **A. Perbaiki semuanya** | Diperbaiki (6 dialog tidak termasuk; lihat di bawah) |
| A-2027-3 | Draf lintas pintu + perubahan Pengaturan belum disimpan | **A. Perbaiki keduanya** | Diperbaiki + e2e |
| K29 (2027-01-03) | CI workflow aktif vs ATURAN-AI §4.2; izin 2026-12-29 | **B. Pertahankan CI dan catat izinnya** | Dicatat di `ATURAN-AI` §4.18; workflow tidak diubah; tagihan GitHub tugas pemilik |

### Masih terbuka (butuh keputusan/penegasan pemilik)

| Kode | Konteks | Pilihan | Konsekuensi | Rekomendasi & default |
|---|---|---|---|---|
| Q-D6 | Enam dialog non-konfirmasi tanpa Escape/focus trap | **A.** Migrasi ke `Sheet`/`Modal`; **B.** Biarkan + catat | A: perilaku keyboard berubah (lebih baik), risiko regresi kecil–sedang. B: WCAG tetap gagal | **A**; default B (tidak ada perubahan) |
| Q-F2 | Kata sandi backup: Generate 6 kata dari 30 (±29 bit); minimum 8 karakter | **A.** Biarkan; **B.** Naikkan ke 8–10 kata + minimum lebih tinggi; **C.** Hanya perbaiki label | B: sandi lama tetap bisa dibuka, sandi baru lebih kuat; mengubah perilaku pembuatan sandi | **B**; default A |
| Q-B5 | Restore menghapus draf Catat Sesi tanpa peringatan; draf tidak di pre-restore | **A.** Tambah peringatan di dialog; **B.** Sertakan draf di pre-restore + peringatan; **C.** Biarkan | A: draf tetap hilang tetapi tutor tahu. B: ada salinan; format pre-restore berubah | **A** (risiko rendah); default A |
| Q-D8 | 10–11 px di luar pengecualian sumbu; kontrak 13/15/18/24 vs pemakaian 12/14 | **A.** Normalkan ke 13/15/18/24; **B.** Ubah kontrak ke 12/14/…; **C.** Hanya perbaiki <12 px | A/B: perubahan visual luas; C: terbatas | **C** sekarang, B kemudian; default C (tidak ada perubahan) |
| Q-H3 | Precache 4,42 MB, 84 font; sebagian subset non-Latin & woff | **A.** Impor subset latin / globIgnores; **B.** Biarkan | A: instalasi lebih ringan; perlu izin `vite.config.ts` (§3) dan uji font non-Latin offline | **A**; default B |
| Q-E5 | Tombol kembali Android tidak menutup modal | **A.** Tutup modal dulu; **B.** Biarkan | A: perilaku history berubah; perlu hook dan uji e2e | **A**; default B |

---

## 7. Rencana gelombang (status)

| Gelombang | Sasaran | Berkas utama | Dependency | Penerimaan terukur | Penjaga | Gate | Status |
|---|---|---|---|---|---|---|---|
| 1 — Uang/data/kontrak | Tolak PAID; ringkasan hapus; draft ganda; costOverride 0; teks K9; konfirmasi | `paymentRepo.ts`, `studentRepo.ts`, `captureDraftRepo.ts`, `sessionCostPatch.ts`, `SessionNoteEditModal.tsx`, `ManualInvoiceForm.tsx`, `docs/01-PANDUAN-TAGIHAN.md` | Keputusan pemilik A-2027-1 | Tes fokus + suite hijau; pesan UI benar | `invoiceRecovery`, `studentDelete`, `captureDraftRepo`, `sessionCostPatch`, `deadBillingText` | tsc · suite · build | **Selesai** |
| 2 — Alur inti | Klik ganda murid; draf lintas pintu; konfirmasi Pengaturan; bilah simpan | `StudentForm.tsx`, `CaptureSession.tsx`, `useCaptureDraft.ts`, `captureDraftRepo.ts`, `Settings.tsx`, `SettingsUnsavedSheet.tsx`, `SettingsSaveBar.tsx` | Keputusan A-2027-3 | e2e baru lulus; IndexedDB satu baris/draf terjangkau/tidak ada kehilangan | `e2e/student-double-submit`, `e2e/capture-draft-offer`, `e2e/settings-unsaved-guard` | tsc · suite · build · e2e fokus | **Selesai** |
| 3 — Aksesibilitas | Kontras placeholder/sumbu/invoice/changelog; fokus input; 44 px | `index.css`, chart, `ChangelogModal.tsx`, `InvoiceModal.tsx`, `CaptureSession.tsx`, `Students.tsx` | Keputusan A-2027-2 | Semua ambang lolos pada e2e; tidak ada overflow 320/390 | `e2e/a11y-audit-2027`, `a11ySourceGuard` | tsc · suite · build · e2e fokus | **Selesai** |
| 4 — Arsitektur/duplikasi | Satu aturan scope `session_count`; lapisan `lib`; ekspor mati; pesan galat | `reportRepo`, `reportAvailability`, `MonthlyReport`, `studentCockpit`, `sessionTemplates`, `useAiAction`, repo | — | Perilaku tetap; tsc/suite hijau | Tes fokus | tsc | **Belum** |
| 5 — Performa/PWA | CHANGELOG/Dexie di entry; precache font; timeout Drive; N+1 | `version.ts`, `ChangelogModal`, `PinResetInvite`, `vite.config.ts` (izin), `driveBackup.ts`, repo | Izin `vite.config.ts` / keputusan | Anggaran bundle & precache membaik; tidak ada regresi offline | Anggaran + tes | build · benchmark | **Belum** |
| 6 — Kosmetik/dokumen | Sisa D-06/D-08/D-09/D-10; I-06; register/angka | dokumen, komponen | Keputusan Q-D6/Q-D8/Q-F2 | check:docs 0; tinjauan visual | — | check:docs | **Sebagian** (register, README, panduan, PEKERJAAN, SERAH, ATURAN-AI notes selesai) |

---

## 8. Status eksekusi & gate

**Dikerjakan (2027-01-02):**
- Kode: `paymentRepo.ts`, `studentRepo.ts`, `captureDraftRepo.ts`, `sessionCostPatch.ts`, `SessionNoteEditModal.tsx`, `ManualInvoiceForm.tsx`, `StudentForm.tsx`, `StudentActionsSheet.tsx`, `CaptureSession.tsx`, `Settings.tsx`, `SettingsSaveBar.tsx`, baru `SettingsUnsavedSheet.tsx`, `index.css`, `BarChart.tsx`, `LineChart.tsx`, `ChangelogModal.tsx`, `InvoiceModal.tsx`, `Students.tsx`, `db/repos/index.ts`.
- Tes: `invoiceRecovery.test.ts`, `studentDelete.test.ts`, `captureDraftRepo.test.ts`, `sessionCostPatch.test.ts`, baru `deadBillingText.test.ts`, `a11ySourceGuard.test.ts`; e2e baru 4 berkas (`student-double-submit`, `capture-draft-offer`, `settings-unsaved-guard`, `a11y-audit-2027`).
- Dokumen: `ATURAN-AI.md` (keputusan K29/§4.18, koreksi D14, catatan `check-version-sync`), `PEKERJAAN.md` (baris audit, penutupan 45-A/B, catatan checklist, potret §2, riwayat), `REGISTER-KODE.md`, `README.md`, `docs/README.md`, `docs/06-ARSITEKTUR-KODE.md`, `docs/07-PERSYARATAN-DOKUMENTASI.md`, `docs/01-PANDUAN-TAGIHAN.md`, `SERAH-TERIMA.md` (kepala + §4.39 + §4.40 + §6).
- **Tidak ada versi yang dinaikkan; tidak ada rilis; skema Dexie tetap v16; tidak ada berkas §3 yang disentuh; tidak ada data asli disentuh.**

**Gate yang benar-benar dijalankan (potret 2027-01-02):**
- Awal: `npx tsc -b` exit 0; `npx eslint .` exit 0; `npm run test:sandbox` 152 berkas/2.034 tes lulus (102,20 dtk); `npm run check:docs` hijau.
- Akhir gelombang: `npx tsc -b` exit 0; `npm run test:sandbox` **154 berkas / 2.044 tes lulus** (65,12 dtk); `npm run build` exit 0 (137 berkas, 4,39 MB/2,43 MB gzip, precache 142 entri 4.321,71 KiB, secret scan 58 berkas, versi sinkron); `npx eslint .` exit 0; `npm run check:docs` exit 0 (**81 md; 357 tautan; 0 rusak**; 45 butir ✅44 ⏭1).
- Playwright fokus: 6 tes baru lulus di **chromium dan mobile** (12 eksekusi); `e2e:uiux` **72 lulus** (run pertama chromium 36 lulus; dua tes mobile tertunda 1,4 jam karena sesi/mesin tertunda, run ulang mobile 36 lulus dalam 2,0 menit); `e2e` penuh dan `e2e:pwa` **tidak dijalankan** pada putaran ini.
- **Uji mutasi penjaga (6):** melepas guard PAID, mengembalikan ringkasan hapus ke sesi DONE, melepas guard draf per-scope, mengembalikan `overrideAsli ?? null`, mengembalikan label "di luar tutup bulan", dan mengembalikan `fill="var(--border-strong)"` semuanya membuat tes fokus **gagal karena assertion**; setiap berkas dipulihkan byte-identik (SHA-256 dicocokkan). Bukti: `mutation-guard.log`.

**Status tiap temuan utama:** C-03 selesai; E-03 selesai; B-01 selesai; E-01 selesai; E-06 selesai; D-07 selesai; D-05 selesai untuk tombol yang diukur; D-04/D-02/D-01/D-03 selesai; C-01 selesai; B-02 selesai; A-04 selesai. Sisanya terbuka seperti tabel §3.

**Perubahan yang tidak dilakukan (sengaja):**
- Tidak menghapus/mengubah `.github/workflows/ci.yml` atau `vite.config.ts`; pemilik memutuskan CI tetap aktif (K29, 2027-01-03).
- Tidak mengubah 6 dialog (di luar izin), tidak menaikkan semua teks <12 px, tidak mengubah arsitektur `finance.ts`/`financePipeline.ts`/`csv.ts`/`template`/`STEP_META`/prompt `aiClient.ts` (terlarang §3).
- Tidak menambah pustaka, tidak mengubah skema Dexie, tidak menjalankan reset total, tidak memulihkan backup asli, tidak memakai data asli.

---

## 9. Batas kejujuran

- **E2E penuh tidak dijalankan.** Yang dijalankan: 12 eksekusi tes fokus baru (6 tes × chromium+mobile), `e2e:uiux` 72 lulus (36 chromium + 36 mobile; run mobile diulang setelah run pertama tertunda 1,4 jam), dan unit suite. `e2e` 120an tes dan `e2e:pwa` belum dijalankan pada keadaan sesudah perubahan; perilaku PWA/offline nyata, Google Drive, kamera, unduhan, cetak, WhatsApp, perangkat pemilik di luar jangkauan.
- **Pengukuran UI memakai Chromium emulasi 390×640/320×640**, bukan perangkat; safe-area/iOS tidak teruji. `ui-audit.mjs` sendiri sempat salah menjepit koordinat sehingga "covered" palsu; sudah diperbaiki dan dijalankan ulang (bukti di `ui-audit.log`; angka covered yang dipakai adalah hasil kedua).
- **Sebagian temuan berasal dari bacaan kode/subagent dan belum direproduksi runtime** — ditandai "inferensi"/"belum" di tabel: B-03, B-04, B-05, E-04, E-05, F-01/F-02, H-01/H-02/H-03/H-04/H-05, G-04, I-06, D-08/D-09/D-10.
- **Berkas bukti §4.38 ditemukan** di `.design-audit/audit/2027-01-02/` (timestamp 20:22–20:27): `scope-audit.log`, `index-audit.log`, `tsc.log`, `eslint.log`, `suite.log`, `build.log`, `check-docs.log`. Catatan subagent I yang menyebut delapan berkas itu hilang adalah salah jalur (dicari di dalam repo). Bukti sesi ini ada di folder yang sama (log, JSON, screenshot probe).
- **Pemindaian statis** tidak membaca seluruh 305 berkas baris-per-baris; jumlah temuan minor bisa bertambah. `eslint .` hijau tetapi tidak mencakup `api/*.js`/`scripts/*.mjs`.
- **Angka adalah potret**; jangan mengutipnya sebagai keadaan hari ini tanpa mengukur ulang. `.design-audit-suite.json` diperbarui ke 2.044/154 pada putaran ini.
- **Status CI GitHub** tidak bisa diverifikasi dari mesin ini; klaim run gagal berasal dari catatan SERAH §4.34 (2026-12-29), bukan pemeriksaan langsung.
- **Tidak ada klaim "sempurna".** Yang bisa diklaim: cakupan A–J, bukti yang ditunjukkan, dan sisa yang tercatat di atas.

---

## 10. Indeks bukti sesi ini (`.design-audit/audit/2027-01-02/`)

- `audit-baseline-gate.log` — tsc, check:docs, measure loc, eslint (awal).
- `audit-baseline-suite.log` — suite 152/2.034.
- `ui-audit.mjs`, `ui-audit.log`, `ui-metrics-390.json`, `ui-metrics-320.json`, `ui-shots/*.png` — pengukuran UI & tangkapan layar 390/320 (sebelum perbaikan aksesibilitas).
- `ui-probe.mjs`, `ui-probe.json`, `ui-probe.log`, `ui-shots/probe-*` — reproduksi E-01/E-03/D-07 sebelum perbaikan.
- `ui-probe2.mjs/json/log` — klik ganda sinkron Simpan Murid (2 baris) sebelum perbaikan.
- `ui-probe3.mjs/json/log` — klik ganda Simpan Sesi (1 sesi; kandidat dibantah).
- `wave-e2e-focused.log`, `wave-e2e-focused2.log` — hasil e2e fokus.
- `wave-e2e-focused-mobile.log`, `wave-e2e-uiux.log`, `wave-e2e-uiux-mobile.log` — e2e fokus project mobile dan e2e-uiux.
- `mutation-guard.log` — enam uji mutasi penjaga (C-03, B-01, B-02, A-04, C-01, D-01) gagal sebagai assertion lalu dipulihkan byte-identik.
- `wave-gate-full.log` — suite 154/2.044, build, eslint, check:docs.
- `wave-docs-k29.log` — gate dokumen setelah K29 dicatat (0 pelanggaran).
- `ui-audit/` (induk) berisi artefak guard lama; tidak diubah.

**Berkas sumber utama yang dibaca/diubah:** lihat §8 dan tabel §3. Aturan, keputusan, dan daftar kerja tetap di `ATURAN-AI.md`, `PEKERJAAN.md`, `SERAH-TERIMA.md`.

---

## 11. Addendum 2027-01-03 — K29 (CI tetap aktif; izin 2026-12-29 dicatat)

- Pemilik memilih opsi **B** atas Q-CI: `.github/workflows/ci.yml` **tidak dihapus/diubah**, CI GitHub tetap aktif, dan izin 2026-12-29 untuk CI, penjaga build (`verify-production-build`, `verify-bundle-budget`, `check-version-sync`), serta `vite.config.ts` (precache/ikon PWA) dicatat resmi sebagai **K29** di `ATURAN-AI.md` §4.18.
- `ATURAN-AI` §3 (pengecualian), §4.2 (baris "Integrasi berkelanjutan" menjadi Aktif), §4.18 (K29), dan §6 (catatan `check-version-sync`) diperbarui; `REGISTER-KODE.md`, `PEKERJAAN.md`, `SERAH-TERIMA.md` §4.40, dan `PROMPT-SESI-BERIKUTNYA.md` diselaraskan.
- Tidak ada perubahan kode, workflow, dependensi, atau skema pada putaran K29. Beberapa saat kemudian pada hari yang sama, atas permintaan pemilik, seluruh perubahan audit dirilis sebagai **v1.141.0** (tiga berkas rilis + `package-lock.json`; lihat `docs/RIWAYAT-RILIS.md`). Gate dokumen: `npm run check:docs` 0 pelanggaran.
- Batas: kegagalan CI karena tagihan/akun GitHub tetap tugas pemilik; sampai itu dibereskan, CI belum menjadi penjaga yang berjalan. Gate lokal tetap wajib.
