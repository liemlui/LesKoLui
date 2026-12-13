# PROMPT — Gelombang 3: bukti rilis, data lama, dan penutupan

> **Satu-satunya berkas prompt proyek ini.** Isi berkas ini diganti, bukan ditambah dengan
> `PROMPT-*.md` baru. Bukan daftar pekerjaan; daftar tetap `PEKERJAAN.md`. Kalau ada pertentangan,
> `ATURAN-AI.md` dan `PEKERJAAN.md` yang menang.
>
> **Untuk:** model penalaran kuat. **Sifat:** bukti rilis dan penutupan — **bukan** pembangunan
> fitur baru. **Tanggal acuan:** 2026-12-14 · **Versi berjalan:** 1.126.0 · **Skema:** Dexie v16.

---

## 1. Mandat

Gelombang 1 dan 2 sudah dikerjakan di working tree (belum tentu di-commit). Tugas Anda **bukan**
menambah fitur, melainkan membuktikan bahwa perubahan itu aman untuk dirilis, menutup dokumen
rilis, dan menaikkan versi dengan benar.

Pertanyaan yang harus dijawab:

> **Apakah perubahan integritas tagihan, jalan keluar data lama, no-show, kunci uang audit, dan
> foto laporan final ini sudah cukup terbukti untuk dirilis — dan apa yang masih belum terbukti?**

**Keluaran:** satu laporan akhir berisi gate, bukti E2E, hasil uji restore, batas kejujuran, dan
status rilis. Jangan menambah fitur. Jangan mengubah keputusan pemilik K1–K7.

---

## 2. Fakta yang mengikat

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`; akar workspace bukan repo git |
| Stack | React + TypeScript + Vite, Dexie/IndexedDB **v16**, PWA, tanpa API data |
| Versi | `1.126.0` dibaca dari `package.json`; belum dinaikkan untuk Gelombang 1–2 |
| Keputusan baru | `docs/kerja/ATURAN-AI.md` **§4.12 K1–K7** (tagihan, statusless, no-show, audit, foto, restore) |
| Data asli | **tidak boleh dipakai** untuk audit ini. Uji dengan fixture sintetis/salinan |
| Kata sandi arsip | tidak tersedia; jangan menebak atau menuliskannya |
| Sandbox | suite/build butuh shim `.dsh-vitest-shim.cjs` di folder induk, `NODE_OPTIONS` jalur relatif, satu proses PowerShell |
| E2E | `npm run e2e` dan `npm run e2e:uiux` berbagi port 5174 → **berurutan**, butuh izin sandbox penuh |
| Bukti audit | `docs/kerja/AUDIT-2026-12-13-LAPORAN-TAGIHAN.md`, `.design-audit/audit/2026-12-13/` |

---

## 3. Yang sudah dikerjakan (jangan diulang, tetapi wajib dibuktikan)

### Gelombang 1
- **#6** — penyelarasan nominal/periode hanya otomatis UNPAID; PAID/manual tidak berubah; >1 tagihan ditolak dan diarahkan ke Koreksi duplikat; tagihan manual/PAID belum terhubung memunculkan pilihan **(a) sudah tercakup** / **(b) buat tagihan terpisah** / tautkan dengan penjelasan dampak.
- **#1** — yatim hanya otomatis UNPAID; yatim PAID ditolak; koreksi duplikat tanpa “void” dengan PIN + snapshot; restore ditolak bila membuat dobel; snapshot yatim bisa dipulihkan dengan konfirmasi khusus.
- **#2** — laporan statusless dimaterialkan menjadi final eksplisit saat penerbitan (A) atau pembatalan tagihan legacy (B), satu transaksi + audit; konflik tumpang-tindih membatalkan semua dan menyebut laporan.
- **#7** — snapshot pembatalan menyimpan rincian sesi; restore menolak perubahan durasi/tanggal/biaya/murid/status dan menyebut sesinya; snapshot lama wajib konfirmasi khusus.

### Gelombang 2
- **#3** — “Tetap tagihkan” hanya untuk murid paket; daftar no-show lama murid bulanan yang belum tercakup tagihan mana pun tampil di Keuangan dengan label **“periksa dulu”**; draf/laporan tanpa tagihan tetap muncul; tidak ada penagihan otomatis.
- **#4** — nominal di Riwayat Aktivitas disamarkan saat uang terkunci dan tampil setelah PIN; data audit tidak diubah.
- **#5** — perawatan foto otomatis dan manual melewati sesi yang dirujuk laporan final (termasuk statusless), dengan jumlah yang dilewati ditampilkan.

**Berkas utama yang berubah:** `src/db/repos/paymentRepo.ts`, `reportRepo.ts`, `sessionRepo.ts`, `src/db/types.ts`, `src/screens/MonthlyReport.tsx`, `src/screens/payments/{TagihanTab,InvoiceRow,useInvoiceRecovery,CancelledInvoicesSection}.tsx`, `src/screens/home/{ManageSessionSheet.tsx,manageSessionForm.ts}`, `src/screens/settings/{AuditLogViewer,PhotoMaintenance}.tsx`, `src/lib/{auditDisplay,photoMaintenance}.ts`, `src/App.tsx`, `src/db/repos/index.ts`, `docs/kerja/ATURAN-AI.md` §4.12.

**Sebelum bekerja:** periksa `git status -sb` dan `git log -1`. Perlakukan perubahan Gelombang 1–2 sebagai pekerjaan sesi sebelumnya: jangan `reset`, `checkout`, atau menghapusnya untuk “membersihkan” working tree. Jangan `git add -A`; kalau diminta commit, tambahkan berkas satu per satu.

**Tes baru:** `src/__tests__/invoiceIntegrity.test.ts`, `packageRestoreGuard.test.ts`, `legacyNoShow.test.ts`; tes lama diperbarui di `invoiceRecovery.test.ts`, `repos.test.ts`, `auditDisplay.test.ts`, `moneyGate.test.ts`.

**Gate terakhir sebelum prompt ini:** `tsc` lulus, `eslint` lulus, suite **1.730 tes / 127 berkas**, `build` lulus, `check:docs` lulus. Playwright dan pengujian perangkat **belum** dijalankan.

---

## 4. Tugas Gelombang 3

### A. Bukti E2E untuk perilaku baru
Tambahkan spec fokus (fixture sintetis, bukan data asli) yang membuktikan:

1. **Duplikat + koreksi** — satu laporan dengan dua tagihan: keduanya tampil berdampingan, badge “Duplikat”, tombol **Koreksi duplikat** meminta PIN, baris terpilih hilang dari daftar aktif, dan **Pulihkan** ditolak selama tagihan lain masih ada.
2. **Keputusan tagihan manual/PAID** — laporan statusless + tagihan manual belum terhubung: klik “Buat Tagihan” **tidak** langsung membuat tagihan; dialog (a)/(b)/tautkan muncul; (a) tidak menambah baris; (b) menambah satu baris tanpa mengubah tagihan lama; tautkan hanya mengisi `reportId`.
3. **No-show** — murid bulanan tidak menampilkan “Tetap tagihkan”; murid paket menampilkannya; daftar “periksa dulu” hanya memuat no-show yang belum tercakup tagihan (termasuk yang ada di draf/laporan tanpa tagihan).
4. **Riwayat Aktivitas** — saat uang terkunci, nominal tidak ada di body/aria/title; setelah PIN dibuka, nominal tampil.
5. **Foto laporan final** — sesi lama di laporan final tidak diperkecil/dihapus; sesi non-final tetap diproses; jumlah yang dilewati terlihat.

Spec boleh memperluas spec yang sudah ada (`report-export`, `report-unlock`, `billing-session-count.runtime`, `finance`, `session-cost-manual`) atau menambah spec baru di `e2e/`. Jangan mengubah `playwright.config.ts`/`playwright.uiux.config.ts`.

### B. Uji restore dan data lama
1. Jalankan pengecek baca-saja **`.design-audit/audit/2026-12-13/read-only-integrity-check.js`** pada **salinan/fixture**, bukan data asli. Catat jumlah dobel, yatim, statusless bertagihan, dan manual/PAID belum terhubung.
2. Buat backup `.jles` dari dataset sintetis dengan kata sandi uji; restore ke profil peramban bersih; bandingkan jumlah murid/sesi/laporan/tagihan dan total laporan/tagihan.
3. Uji bentuk lama: laporan tanpa `status`, tanpa `billingMode`, tanpa `periodStart/End`; pembayaran tanpa `source`/`dueAt`/`reportId`; snapshot pembatalan **tanpa** `sessions`. Pastikan jalur baca tidak menulis dan restore meminta konfirmasi khusus bila rincian sesi tidak ada.
4. **Jangan** memakai backup asli pemilik. Bila pemilik ingin menguji data nyata, ia menjalankannya sendiri; model tidak meminta kata sandi arsip.

### C. Dokumen dan versi rilis
Naikkan versi **hanya jika** semua gate di bawah lulus. Usulan: **1.127.0** (minor; skema tetap v16). Kalau pemilik sudah menentukan nomor lain, pakai nomor itu.

Ubah **tiga berkas wajib**:
- `package.json` — versi.
- `src/lib/version.ts` — satu entri `CHANGELOG`; judulnya menyebut **semua** isi rilis: integritas tagihan (duplikat/yatim/statusless), keputusan tagihan manual/PAID, no-show, kunci uang audit, foto laporan final.
- `docs/RIWAYAT-RILIS.md` — satu baris riwayat.

Selaraskan juga:
- `docs/kerja/SERAH-TERIMA.md` — kepala tanggal/versi dan §4 batas kejujuran (perilaku baru: koreksi duplikat, statusless, daftar no-show, masking audit, foto final).
- `docs/kerja/PEKERJAAN.md` — satu baris riwayat penutupan; **jangan** menomori ulang bagian.
- `docs/kerja/ATURAN-AI.md` §4.12 — sudah memuat K1–K7; jangan mengubah keputusan.

### D. Gate akhir
Jalankan dari `les-ko-lui/`, sekali di akhir:

```powershell
$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
npx tsc -b
npx eslint .
npm run test:sandbox
npm run build
npm run check:docs
```

Lalu, berurutan dan dengan izin sandbox penuh:

```powershell
npm run e2e
npm run e2e:uiux
```

`npm run e2e` menulis ulang gambar tangkapan layar yang ikut dilacak git. Setelah selesai, pulihkan berkas gambar yang berubah dan pastikan tidak ada yang ikut terkirim.

---

## 5. Definisi selesai

- Spec E2E baru/fokus lulus; tidak ada tes yang hanya lulus sendirian.
- Restore dataset sintetis berhasil; bentuk lama tidak ditulis ulang; konfirmasi snapshot lama bekerja.
- `tsc`, `eslint`, suite, `build`, `check:docs`, `e2e`, `e2e:uiux` lulus (atau kegagalan dijelaskan dengan bukti).
- Tiga berkas versi konsisten; `check:docs` membaca versi baru.
- `SERAH-TERIMA` dan `RIWAYAT-RILIS` menyebut perilaku baru dan batas yang belum terbukti.
- Tidak ada sisa eksekusi di akar repo/`docs/`: skrip sekali pakai, log, `test-results/`, `typecheck-output.txt`, profil peramban. Bukti yang masih dirujuk boleh tinggal di `.design-audit/audit/<tanggal>/`.
- Laporan akhir menyebut: perintah, hasil ringkas, berkas yang berubah, yang belum terbukti, dan keputusan yang diambil sendiri.

---

## 6. Larangan

1. Jangan menambah fitur baru; jangan menilai fitur yang tidak ada sebagai cacat.
2. Jangan mengubah keputusan K1–K7 atau keputusan final lain (B1–B4, D2, D6, D9, D11–D14, D17–D29, 1A/2A/3B/4A/5B/6/7/8B).
3. Jangan menyentuh `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts` (kecuali D19), `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, `src/template/`, `STEP_META`, prompt `aiClient.ts` di luar D12/D19/D29.
4. Jangan menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts` (kecuali D10), jumlah langkah wizard, mode gelap, atau CI.
5. Jangan memakai data asli atau kata sandi arsip; gunakan salinan/fixture sintetis.
6. Jangan memasang unique index atau menaikkan skema; skema tetap **v16**.
7. Jangan menulis “void”; tidak ada status itu.
8. Jangan `git add -A`; jangan reset total (D14); jangan membuat berkas `PROMPT-*.md` baru.
9. Jangan menyalin log panjang ke laporan; tunjuk path.
10. Jangan mengklaim menjalankan sesuatu yang tidak dijalankan. Tulis “belum terbukti”.

---

## 7. Batas kejujuran yang harus disebut di laporan

- WhatsApp nyata, PWA di HP, kamera, unduhan, cetak, dan kuota penyimpanan perangkat di luar jangkauan mesin.
- Rekonsiliasi data asli tidak dijalankan; kata sandi arsip tidak tersedia.
- Playwright membuktikan tampilan di peramban, bukan di HP pemilik.
- Snapshot lama tanpa rincian sesi hanya bisa diperiksa totalnya; itu sebabnya konfirmasi khusus wajib.
- `check:docs` membaca catatan rilis, bukan jumlah tes terkini; angka tes diambil dari keluaran `npm run test:sandbox`.
- PIN Keuangan adalah gerbang tampilan, bukan enkripsi database.

---

## 8. Format laporan akhir

1. **Apa yang berubah** — satu paragraf manusia.
2. **Gate** — perintah dan hasil ringkas (lulus/gagal, jumlah tes, versi).
3. **Bukti E2E/restore** — spec yang lulus dan dataset yang dipakai.
4. **Yang belum terbukti** — daftar jujur.
5. **Keputusan yang diambil sendiri** — satu baris alasan tiap keputusan.
6. **Status rilis** — siap/tidak siap, dengan syarat yang tersisa.
