# PENGUKURAN SEBARAN ALAMI SKOR — K15 — 2026-12-15

> **Status:** pengukuran K15 dijalankan atas satu-satunya ekspor data sah yang tersedia di workspace (`leskolui-data-2026-08-23.csv`, ekspor aplikasi bertanggal 23 Agustus 2026; berkas tidak di-commit dan tidak disalin ke repo). Hanya agregat yang dicatat di dokumen ini; nama murid dan catatan sesi tidak ditulis.

## 1. Alat ukur

- Berkas: `scripts/measure-k15.mjs`.
- Uji mandiri: `node scripts/measure-k15.mjs --self-test` → **OK** (memeriksa parser CSV berkutip, pemisahan bagian SESI, hitungan status, frekuensi skor, dan `pn_measurable=false`).
- Pengukuran: `node scripts/measure-k15.mjs leskolui-data-2026-08-23.csv`.

## 2. Hasil (potret 2026-12-15)

| Ukuran | Nilai |
|---|---:|
| Baris sesi | 1.237 |
| Status DONE | 84 |
| Status CANCELLED | 73 |
| Status SCHEDULED | 1.080 |
| Sesi dengan `Skor` terisi | 77 (semua DONE) |
| Sesi DONE tanpa skor | 7 (8,3% dari DONE) |
| Sesi tanpa skor (termasuk non-DONE) | 1.160 |
| Rentang tanggal ekspor | 2026-05-20 s.d. 2027-08-11 |
| Sebaran skor | 3:2 · 4:2 · 5:3 · 6:7 · 7:7 · 8:11 · 9:6 · 10:39 |
| Min / maks / rata-rata | 3 / 10 / 8,468 |

## 3. Yang dapat dan tidak dapat disimpulkan

- **Dapat:** skor yang tersimpan di ekspor ini adalah skor lama berupa bilangan bulat 3–10, menumpuk di 10 (39 dari 77 sesi berskor). Cakupan pengamatan rendah: hanya 77 dari 1.237 sesi (6,2%) berskor, dan 7 dari 84 sesi DONE tidak punya skor.
- **Tidak dapat:** frekuensi pasangan (P, N) D27 **tidak dapat** diukur dari ekspor ini. Kolom indikator `prepared`, `focused`, `activeAsking`, `drowsy`, `playingPhone`, `restless`, `offTask` tidak ada; yang tersedia hanya skor akhir. Skor tidak dapat dipakai untuk menebak P/N karena beberapa pasangan (P, N) berbagi nilai yang sama (mis. 4,0 untuk P=0,N=1 dan P=1,N=3 pada rumus D27), dan skor ekspor ini pun bukan rumus D27.
- Karena itu pertanyaan keadilan “apakah sebaran alami P/N membuat rumus D27 adil” **belum dapat dijawab**. Tidak ada perubahan rumus D27, tidak ada backfill, tidak ada migrasi data lama (K19 tetap berlaku).

## 4. Tindak lanjut yang diperlukan bila pengukuran P/N ingin diselesaikan

Diperlukan ekspor/backup yang memuat indikator kondisi per sesi (mis. berkas `.jles` atau ekspor baru setelah ada sesi dengan model D27). Setelah berkas itu tersedia, skrip yang sama dapat diperluas untuk menghitung frekuensi (P, N) dan persentase sesi tanpa skor; data mentah tetap tidak perlu disalin ke repo.
