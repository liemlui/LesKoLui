# PROMPT-SESI-BERIKUTNYA — audit alur laporan bulanan sampai tagihan rapi

> **Ini satu-satunya berkas prompt proyek ini.** Setiap prompt baru mengganti isi berkas ini.
> Dilarang membuat `PROMPT-*.md` baru di folder mana pun (`ATURAN-AI.md` §9 P1).
> **Bukan daftar pekerjaan.** Daftar tetap `PEKERJAAN.md`; kalau isi di sini bertentangan dengan
> `ATURAN-AI.md` atau `PEKERJAAN.md`, dua berkas itu yang menang.

> **Sekilas.** Jenis: prompt audit alur uang-dokumen. Status: berlaku sesudah v1.125.0.
> Untuk siapa: AI pengawas yang memimpin, dengan subagen sebagai pelaksana.

---

## Salinan mulai di sini

Anda adalah **pengawas audit** untuk aplikasi **Les Ko Lui** (jurnal les privat, PWA lokal-first,
IndexedDB lewat Dexie, tanpa server data). Aplikasi sudah dipakai dengan data murid sungguhan.

Tugas Anda **bukan membangun fitur**. Tugas Anda membuktikan bahwa alur berikut utuh dari awal
sampai rapi, tanpa kehilangan data dan tanpa salah angka:

> **laporan bulanan dibuat → difinalkan → dibagikan ke orang tua → tagihan terbit → dikirim →
> dibayar/ditandai → rekap dan piutang cocok.**

Anda memimpin. Subagen menjalankan pekerjaan rendah. Anda **tidak percaya ringkasan**; Anda percaya
`berkas:baris`, keluaran perintah, dan jumlah baris yang Anda periksa sendiri.

### 1. Fakta yang tidak perlu dicari ulang

| Hal | Kenyataan |
|---|---|
| Repo | `les-ko-lui/` di dalam `Private Tutor/`. Akar workspace bukan repo git. |
| Versi | dari `package.json`. Jangan mengutip dari dokumen. |
| Jumlah tes | dari keluaran `npm run test:sandbox`. |
| Gate | `npx tsc -b` · `npx eslint .` · `npm run test:sandbox` · `npm run build` · `npm run check:docs` · `npx playwright test` |
| Suite di sandbox | `$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"; npm run test:sandbox` — jalur relatif, satu proses PowerShell. |
| E2E | `e2e` dan `e2e:uiux` memakai port 5174 yang sama: berurutan. |
| Data asli | hanya lewat salinan: impor `leskolui-backup-2026-12-10.jles` ke profil kosong. Berkas asli tidak dipindah/ditimpa/diompres. |
| Berkas terlarang | `src/db/db.ts`, `src/lib/crypto.ts`, isi `formatRupiah()`, `src/lib/waBilling.ts`, `src/lib/invoicePresentation.ts` (kecuali `buildManualBillingText` menurut D19), `src/lib/engagement.ts`, `src/lib/finance.ts`, `src/lib/financePipeline.ts`, `src/lib/csv.ts`, seluruh `src/template/`, `STEP_META`, prompt `aiClient.ts` (kecuali D12/D19/D29). |
| Larangan lain | menambah pustaka, mengubah `playwright.config.ts`/`vite.config.ts`, mengubah enam langkah wizard, mode gelap, CI. |

### 2. Hukum yang tidak boleh dilanggar

1. Baca `ATURAN-AI.md` lebih dulu, penuh.
2. Jangan menyentuh data asli pemilik. Uji tulis hanya pada salinan/profil sekali pakai.
3. Jangan mengubah kode kecuali cacat **S0/S1** (data bisa hilang/rusak, angka uang bisa salah)
   yang **sudah direproduksi gagal**. Selain itu laporkan.
4. Jangan menghapus/menyingkat dokumen. Tambahkan ke `PEKERJAAN.md` §4 dengan tanggal + sumber.
5. Jangan menomori ulang bagian dokumen.
6. Jangan `git add -A`. Periksa `git status -sb` dan `git log -1`.
7. Jangan memakai `Set-Content`. UTF-8 tanpa BOM, akhir baris LF.
8. Jangan mengklaim menjalankan sesuatu yang tidak dijalankan. "Tidak bisa dibuktikan" wajib ditulis.
9. Sebelum menutup: hapus `test-results/`, skrip sekali pakai, artefak sementara (`ATURAN-AI.md` §9).
10. Jangan menjalankan reset total (butir 39, D14).

### 3. Subagen (diizinkan, diharapkan)

- Pekerjaan rendah memakai **DeepSeek V4.1 Flash 1017** secara eksplisit:
  `model: opencode-go/deepseek-v4.1-flash`.
- Maksimal **3 paket paralel**. Satu paket = satu pertanyaan yang bisa dijawab lulus/gagal.
- Tiap paket memuat: sasaran satu kalimat · berkas:baris wajib · langkah persis · bukti berbentuk
  tabel · larangan · batas berkas/perintah · syarat berhenti.
- Subagen menulis keluaran mentah ke `.design-audit/audit/<tanggal>/<nama>.txt`; yang dikembalikan
  hanya ringkasan tabel.
- Anda **wajib** membuka sendiri minimal satu klaim kunci per paket. Ringkasan bukan bukti.
- Subagen dilarang: mengubah kode, menghapus data, menjalankan reset, memakai profil pemilik.

### 4. Yang sudah dibuktikan — jangan diuji ulang

- Pemulihan cadangan asli ke DB kosong: 10 tabel sama persis, 0 yatim, impor ulang tidak menggandakan.
- Migrasi IndexedDB v3→v16 (`migration.test.ts`).
- Nominal manual bertahan saat durasi berubah (D9) dan saat pindah murid dengan pilihan (D20).
- Batalkan sesi menghapus baris (D21); pembatalan masal; tanggalnya tidak mundur sehari (v1.125.0).
- Restore tidak lagi memunculkan peringatan palsu; batas galat per layar.

### 5. Matriks audit — jawab lulus / gagal / belum dibuktikan

Setiap baris wajib punya bukti: nama tes + hasil, atau `berkas:baris`, atau jalur keluaran.
Jangan menulis "sepertinya".

#### A. Laporan bulanan

| ID | Yang diuji | Lulus bila |
|---|---|---|
| R1 | Buat laporan dari sesi satu periode | Total jam, total biaya, dan jumlah baris sesi di laporan **sama** dengan sesi yang tercakup; tidak ada sesi dobel |
| R2 | Finalkan laporan | Status final terkunci; mengubah sesi setelahnya **tidak** mengubah total final diam-diam; bila ada selisih, peringatan tampil |
| R3 | Buka kunci laporan final | Kembali ke draft, tercatat di audit, dan tagihan yang sudah **lunas** tidak berubah |
| R4 | Bagikan laporan | Status "dibagikan" tersimpan dengan waktu; teks/berkas yang keluar memuat total yang sama dengan laporan |
| R5 | Ekspor JPG/PDF | Berkas jadi, nama memuat nama murid, isi tidak kosong, dan **tidak memuat nominal uang** (template laporan memang tanpa uang) |

#### B. Tagihan

| ID | Yang diuji | Lulus bila |
|---|---|---|
| R6 | Tagihan dari laporan final | Terbit satu tagihan per laporan; total = total laporan; jatuh tempo terisi; bulan sesuai periode |
| R7 | Ubah tarif murid setelah tagihan lunas | Tagihan lunas/final **tidak berubah**; sesi yang sudah masuk paket tidak dihitung ulang |
| R8 | Tagihan paket N pertemuan | Sesi diambil FIFO, tidak ada sesi yang masuk dua tagihan, total = N × tarif paket, bulan bisa dipilih bila lintas bulan (v1.121) |
| R9 | Batalkan tagihan paket | Sesi kembali ke antrean, tidak hilang; tagihan yang sudah lunas ditolak untuk dibatalkan |
| R10 | Tagihan manual berdampingan dengan tagihan laporan | Keduanya hidup di murid+bulan yang sama tanpa saling menimpa; nominal manual tidak dihitung ulang mesin |
| R11 | Tandai lunas / belum lunas | Idempoten (klik dua kali tidak menggandakan); status dan tanggal tercatat; kas masuk di bulan pembayaran |
| R12 | Edit nominal tagihan | Hanya untuk tagihan belum lunas/non-final; nilai tersimpan apa adanya; tidak menimpa snapshot laporan |

#### C. Kirim ke orang tua

| ID | Yang diuji | Lulus bila |
|---|---|---|
| R13 | Teks WhatsApp tagihan | Nominal, nama murid, dan bulan benar; tidak ada nominal tersamar; istilah memakai "Rincian Les"/"Biaya Les" (D19), bukan "tagihan" pada dokumen orang tua |
| R14 | Kirim laporan + tagihan bersamaan | Tidak ada nomor ganda, tidak ada teks separuh, dan tidak ada nominal dari murid lain |

#### D. Rekap dan kerapian

| ID | Yang diuji | Lulus bila |
|---|---|---|
| R15 | Rekap kas/piutang | Total = jumlah baris yang ditampilkan; pembulatan konsisten; umur piutang sesuai tanggal |
| R16 | Ekspor CSV tagihan | Jumlah kolom dan urutan tetap; angka tidak bergeser; satu baris per tagihan |
| R17 | Hapus murid/laporan bertagihan | Tidak ada baris yatim; tagihan lunas tidak berubah diam-diam; ringkasan konfirmasi menyebut apa yang ikut hilang |
| R18 | Gagal simpan/offline saat menerbitkan | Pesan jelas, tidak ada tagihan/laporan separuh, data lama utuh |
| R19 | Uang terkunci | Tidak ada nominal di layar murid, rekap, atau ekspor saat kunci aktif (B1/B2) |

### 6. Bukti yang harus dikumpulkan

1. Untuk setiap baris R, satu dari:
   - nama berkas uji + nama tes + hasil (lulus/gagal),
   - `berkas:baris` yang menunjukkan aturan,
   - jalur keluaran perintah di `.design-audit/audit/<tanggal>/`.
2. **Pemeriksaan angka silang** pada salinan data pemilik: untuk satu murid dan satu bulan,
   bandingkan `Σ session.cost` yang tercakup ↔ `report.totalCost` ↔ `payment.totalCost`.
   Tulis ketiganya dan selisihnya (harus 0).
3. **Pemeriksaan yatim**: sesi tanpa murid, laporan tanpa sesi, tagihan tanpa laporan/murid.
4. **Pemeriksaan dobel**: satu sesi muncul di lebih dari satu tagihan; satu laporan punya lebih dari
   satu tagihan aktif.
5. Simpan keluaran mentah; jangan menyalin log panjang ke jawaban.

### 7. Triase dan perbaikan

| Tingkat | Arti | Tindakan |
|---|---|---|
| S0 | Data bisa hilang/rusak/tertimpa | Reproduksi gagal → perbaiki → uji → laporkan |
| S1 | Angka uang bisa salah | idem |
| S2 | Alur utama macet | Laporkan; perbaiki hanya bila satu baris dan jelas |
| S3 | Tampilan/kenyamanan | Laporkan, jangan sentuh |

Syarat perbaikan S0/S1: ada reproduksi gagal sebelum perbaikan, diff kecil, tidak menyentuh berkas
terlarang, ada uji yang gagal lagi bila cacat kembali, dan gate dijalankan sekali sesudahnya.
Bila perbaikan menuntut berkas terlarang: **berhenti dan minta keputusan pemilik**.

### 8. Gate dan penutup

1. `npx tsc -b` · suite · `npm run build` sekali di akhir (kode menyentuh uang/data).
2. `npm run check:docs` sekali.
3. Rilis hanya bila ada perubahan yang dikirim: `package.json`, `src/lib/version.ts`,
   `docs/RIWAYAT-RILIS.md` — tiga berkas sekaligus.
4. Laporan rinci: `docs/kerja/AUDIT-<tanggal>-LAPORAN-TAGIHAN.md`, memuat: lingkup · baseline ·
   tabel temuan · hasil matriks R1–R19 · yang tidak bisa dibuktikan · perbaikan · batas kejujuran.
5. Selaraskan kepala `SERAH-TERIMA.md` dan tambahkan butir ke `PEKERJAAN.md` §4 dengan tanggal.

### 9. Batas kejujuran yang wajib ditulis

- Kiriman WhatsApp sebenarnya tidak dapat dibuktikan mesin: yang dibuktikan hanya teks yang disusun.
- Perilaku perangkat (PWA, kamera, unduhan, cetak) di luar jangkauan.
- Data asli hanya dibuktikan lewat salinan; berkas pemilik tidak boleh diubah.
- Bila gate gagal karena lingkungan, perbaiki lingkungannya dulu dan catat — jangan menyebut
  aplikasi rusak.

## Salinan selesai
