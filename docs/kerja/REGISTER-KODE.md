# REGISTER-KODE — satu skema kode pekerjaan dan peta alias lama

> **Sekilas.** Jenis: register rujukan. Status: berlaku; diperbarui 2027-01-03.
> Untuk siapa: agen AI dan manusia yang membaca dokumen aktif maupun arsip.
> Baca kalau: menemukan kode pekerjaan lama di arsip, riwayat rilis, atau komentar kode.
> **Bukan daftar pekerjaan** — daftar kerja aktif tetap [`PEKERJAAN.md`](PEKERJAAN.md).

## 1. Skema kanonik

**Kode pekerjaan memakai satu format: `PK-` + tiga digit (`PK-001` … `PK-999`), tanpa titik dua, tanpa spasi, dan selalu tiga digit.** Nomor menentukan jenis pekerjaan; tidak ada awalan lain untuk pekerjaan baru.

| Rentang | Jenis | Isi |
|---|---|---|
| `PK-001`–`PK-010` | Tugas gelombang | Dulu `G3-01`…`G3-10` |
| `PK-011`–`PK-015` | Area cockpit | Dulu `A`–`E` (A→011, B→012, C→013, D→014, E→015) |
| `PK-016`–`PK-019` | Tahap alur Laporan ↔ Tagihan ↔ Uang | Dulu `T1`–`T4` |
| `PK-031`–`PK-041` | Tugas gelombang lama | Dulu `G1-01`…`G1-11` |
| `PK-051`–`PK-061` | Tugas gelombang lama | Dulu `G2-01`…`G2-11` |
| `PK-101`–`PK-117` | Temuan audit laporan/tagihan 2026-12-13 | Dulu `F-A`…`F-Q` |
| `PK-121`–`PK-128` | Temuan audit data/uang 2026-12-10 | Dulu `F1`–`F8` (hanya arsip) |

**Bukan kode pekerjaan (tidak diubah):**
- **Keputusan pemilik** — `B1`–`B4`, `D1`–`D29`, `K1`–`K29`, `M1`–`M7`, `F12-A`, `F7-A`, `Q1`–`Q45`, `1A`/`2A`/`3B`/`4A`/`5B`/`6`/`7`/`8B`. Ini rujukan hukum di `ATURAN-AI.md` §4 dan dipakai di tes/riwayat; tetap seperti aslinya.
- **Tingkat keparahan** — `S0`–`S4` → dibaca sebagai `SEV-0`–`SEV-4` (severity). Ini bukan nomor pekerjaan.
- **Aturan dokumentasi** — `P1`–`P11` di `07-PERSYARATAN-DOKUMENTASI.md` dan `R1`–`R3` di `scripts/check-docs.mjs`; lokal pada berkasnya masing-masing.
- **ID matriks audit lama** — `F1`–`F8`, `D1`–`D8`, `U1`–`U9`, `S1`–`S8`, `A1`–`A4`, `T1`–`T2` pada `AUDIT-2026-12-10`; dibekukan di arsip.
- **Kode aturan lama TASK-10** — `W1`–`W9`, `J1`–`J4`, `G0`–`G9`, `L0`–`L11`; hanya ada di arsip `TASK-10` dan riwayat; tidak dipakai di dokumen aktif.
- **ID temuan lama 2026-10-15** — `A1`–`A8`, `B1`–`B8`, `C1`–`C9`; dibekukan di `arsip/KEPUTUSAN-PEMILIK-2026-10-15.md`.

## 2. Peta pemetaan lama → baru

| Lama | Baru |
|---|---|
| `G3-01` `G3-02` `G3-03` `G3-04` `G3-05` `G3-06` `G3-07` `G3-08` `G3-09` `G3-10` | `PK-001` … `PK-010` |
| `A` `B` `C` `D` `E` (cockpit) | `PK-011` `PK-012` `PK-013` `PK-014` `PK-015` |
| `T1` `T2` `T3` `T4` (tahap 2026-12-15) | `PK-016` `PK-017` `PK-018` `PK-019` |
| `G1-01` … `G1-11` | `PK-031` … `PK-041` |
| `G2-01` … `G2-11` | `PK-051` … `PK-061` |
| `F-A` `F-B` `F-C` `F-D` `F-E` `F-F` `F-G` `F-H` `F-I` `F-J` `F-K` `F-L` `F-M` `F-N` `F-O` `F-P` `F-Q` | `PK-101` … `PK-117` |

Alias `PK-` juga dipakai di dokumen aktif untuk semua rujukan di atas; dokumen arsip sengaja dibekukan dengan kode lamanya dan dapat diterjemahkan lewat tabel ini.

## 3. Inventaris pola kode di dokumentasi

| Pola | Makna | Lokasi utama |
|---|---|---|
| `Q1`–`Q45` | Keputusan pemilik gelombang awal | `arsip/GELOMBANG-*`, `arsip/RIWAYAT-PEKERJAAN-2026-10.md`, `ATURAN-AI.md` §4.2 |
| `B1`–`B4` | Konstitusi produk | `ATURAN-AI.md` §4.1, dokumen aktif |
| `D1`–`D29` | Keputusan pemilik 2026-10-05 s.d. 2026-12-11 | `ATURAN-AI.md` §4.3–§4.11, `SERAH-TERIMA.md`, `RIWAYAT-RILIS.md` |
| `K1`–`K28` | Keputusan pemilik 2026-12-13/15 | `ATURAN-AI.md` §4.12–§4.15, `PEKERJAAN.md` |
| `K29` | Keputusan pemilik 2027-01-03 (penegasan CI/penjaga build/`vite.config.ts` 2026-12-29) | `ATURAN-AI.md` §4.18 |
| `M1`–`M7` | Keputusan pemilik 2026-12-30 | `ATURAN-AI.md` §4.17, `SERAH-TERIMA.md` §4.36 |
| `F12-A`, `F7-A` | Keputusan pemilik 2026-12-28 | `ATURAN-AI.md` §4.16 |
| `G1-xx`, `G2-xx`, `G3-xx` | Tugas per gelombang | aktif: sudah dinormalisasi ke `PK-*`; arsip tetap |
| `T1`–`T4` | Tahap alur Laporan↔Tagihan↔Uang | aktif: sudah `PK-016`–`PK-019`; arsip |
| `A`–`E` | Area cockpit | arsip `RENCANA-COCKPIT.md`; aktif memakai `PK-011`–`PK-015` |
| `F-A`–`F-Q` | Temuan audit 2026-12-13 | arsip `AUDIT-2026-12-13-LAPORAN-TAGIHAN.md`; aktif memakai `PK-101`–`PK-117` |
| `F1`–`F8`, `D1`–`D8`, `U1`–`U9`, `S1`–`S8`, `A1`–`A4`, `T1`–`T2` | ID matriks audit 2026-12-10 | arsip `AUDIT-2026-12-10-DATA-UANG.md`; kutipan historis di `PEKERJAAN.md` |
| `W1`–`W9`, `J1`–`J4`, `G0`–`G9`, `L0`–`L11` | Kode aturan/temuan lama TASK-10 | arsip `TASK-10-tarif-dan-pengelolaan-tagihan.md` |
| `S0`–`S4` | Tingkat keparahan | audit arsip; dibaca sebagai `SEV-0`–`SEV-4` |
| `P1`–`P11` | Persyaratan dokumentasi | `07-PERSYARATAN-DOKUMENTASI.md` |
| `R1`–`R3` | Aturan gate `check-docs` | `scripts/check-docs.mjs`, `SERAH-TERIMA.md` |
| `P0`–`P9` | Probe/audit lama | arsip audit dan `PEKERJAAN.md` (rujukan historis) |
| `A1`–`A8`, `B1`–`B8`, `C1`–`C9` | Temuan 2026-10-15 | arsip `KEPUTUSAN-PEMILIK-2026-10-15.md` |
| `1A`, `2A`, `3B`, `4A`, `5B`, `6`, `7`, `8B` | Putusan audit 2026-12-13 | `ATURAN-AI.md` §4.12, `PEKERJAAN.md` |
