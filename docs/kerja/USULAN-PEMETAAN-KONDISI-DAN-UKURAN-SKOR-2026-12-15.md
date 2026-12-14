# USULAN PEMETAAN KONDISI & UKURAN KEADILAN SKOR — 2026-12-15

> **Status:** bahan keputusan pemilik (K14 dan K15). **Tidak ada kode, urutan langkah, label, atau rumus skor yang diubah** berdasarkan dokumen ini. Angka di bawah adalah pengukuran mekanis rumus D27, bukan data siswa nyata.

## 1. Keadaan kode yang verified

Langkah Kondisi di `src/screens/CaptureSession.tsx` saat ini berurutan:

1. **Kondisi les hari ini** — tiga tombol (`Berjalan lancar`, `Seperti biasa`, `Berat hari ini`), disimpan sebagai fakta dan **tidak** mengubah skor.
2. **Yang menonjol hari ini** — enam indikator depan (`Sudah siap`, `Sangat fokus`, `Aktif bertanya`, `Cepat paham`, `Main HP`, `Mengantuk`) dan lima indikator lain di balik tombol.
3. **Suasana hati** — tujuh pilihan (`Semangat`, `Fokus`, `Biasa`, `Lelah`, `Kesulitan`, `Cemas`, `Frustrasi`), konteks dan **tidak** mengubah skor.
4. **Situasi Hari Ini** — sebelas chip cepat dan catatan bebas, konteks untuk tutor/AI dan tidak dikirim ke WA orang tua.
5. **Observasi lanjutan** — label perilaku dan kualitas respons akademik.

**Ketidaksesuaian label yang perlu ikut dibereskan bila pemetaan diubah:** `ENGAGEMENT_FLAG_META` masih menampilkan delta lama `+2`, `+1`, `−1` pada sebelas indikator. Padahal rumus D27 (`calcEngagementScoreV2`) hanya memakai empat sinyal langsung:

- positif: `prepared`, `focused`, `activeAsking` (P);
- perhatian: `drowsy`, `playingPhone`, `restless`, `offTask` (N).

`quickLearner`, `needsRepetition`, `hwMissed`, dan `bathroomBreaks` tetap tersimpan sebagai pengamatan, tetapi **tidak ikut rumus skor V2**. Label bobot lama karena itu tidak boleh dibiarkan menjadi janji bahwa keempatnya mengubah skor.

## 2. Tiga opsi pemetaan (belum ada yang diterapkan)

### Opsi A — Pertahankan urutan, perbaiki label dan pemisahan

- Tetap lima bagian seperti sekarang; hanya perbaiki label bobot agar sesuai D27 dan beri judul kecil **Pengamatan skor** vs **Konteks**.
- **Akibat:** paling kecil risikonya dan paling cepat; tutor masih melihat lapisan yang banyak, tetapi tidak lagi diberi bobot palsu.
- **Tidak terjadi:** urutan langkah, jumlah langkah wizard, dan rumus skor tidak berubah.

### Opsi B — Ringkas menjadi tiga blok: Pengamatan, Konteks, Pemahaman

- Blok 1 **Pengamatan skor**: sinyal yang benar-benar dihitung D27 (3 positif + 4 perhatian), dengan label tanpa angka bobot atau angka yang sesuai rumus.
- Blok 2 **Konteks sesi**: Kondisi les, suasana hati, situasi, dan catatan bebas — semuanya tidak mengubah skor.
- Blok 3 **Pemahaman & tindak lanjut**: observasi lanjutan (`responseTag` dan label perilaku) sebagai dimensi terpisah, bukan angka gabungan.
- **Akibat:** lebih cepat dipahami dan jujur terhadap D27; membutuhkan perubahan JSX dan tes tampilan. Skor tidak berubah, tetapi urutan/penempatan kontrol berubah sehingga butir manual kondisi perlu diperiksa ulang pemilik.
- **Tidak terjadi:** tidak ada perubahan data lama, skema, atau bobot.

### Opsi C — Mode cepat dan mode lengkap

- Mode cepat hanya menanyakan Kondisi les + tiga sinyal utama; tombol "Tambah pengamatan" membuka seluruh indikator, suasana, situasi, dan observasi.
- **Akibat:** sesi biasa lebih singkat; risiko ada pengamatan yang tidak tercatat karena tersembunyi, dan menambah keadaan UI baru yang harus diuji.
- **Tidak terjadi:** skor tidak berubah hanya karena kontrol disembunyikan; sesi tanpa sinyal tetap tidak mendapat skor.

**Rekomendasi agen:** **Opsi B** — paling dekat dengan permintaan "lebih akurat dan cepat dipahami", sekaligus menghapus janji bobot yang tidak dipakai D27. Opsi A adalah cadangan terkecil bila perubahan tata letak ingin ditunda. Keputusan akhir tetap milik pemilik.

## 3. Pengukuran keadilan skor D27

Rumus yang berlaku untuk sesi baru (`src/lib/engagement.ts`):

- P = jumlah `prepared`, `focused`, `activeAsking`;
- N = jumlah `drowsy`, `playingPhone`, `restless`, `offTask`;
- bila P+N = 0 → tidak ada skor;
- selain itu `skor = round(1 + 9 × (P+1)/(P+N+2), 1)`.

Tabel mekanis untuk seluruh kombinasi P (0–3) dan N (0–4), dihitung langsung dari rumus di atas:

| P \\ N | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | — | 4,0 | 3,3 | 2,8 | 2,5 |
| 1 | 7,0 | 5,5 | 4,6 | 4,0 | 3,6 |
| 2 | 7,8 | 6,4 | 5,5 | 4,9 | 4,4 |
| 3 | 8,2 | 7,0 | 6,1 | 5,5 | 5,0 |

Yang **terbukti dari rumus**, bukan dari data nyata:

- rentang ekstrem yang mungkin adalah **2,5–8,2**, bukan 1–10; posisi tengah alami formula adalah 5,5;
- satu sinyal positif saja (P=1, N=0) memberi 7,0, sedangkan satu perhatian saja (P=0, N=1) memberi 4,0;
- tambahan manfaat sinyal positif mengecil saat sudah banyak positif (0→1: +1,5; 1→2: +0,8; 2→3: +0,4 pada N=0); tambahan biaya sinyal perhatian juga mengecil pada P=2;
- karena ada penghalusan `(P+1)/(P+N+2)`, skor tidak setara dengan selisih P−N; P=1,N=1 (5,5) lebih tinggi daripada P=0,N=0 yang tidak diberi skor, dan P=3,N=0 belum mencapai 10.

**Yang belum bisa disimpulkan:** apakah sebaran alami P dan N di sesi tutor membuat skor ini adil. Itu membutuhkan hitungan frekuensi pola P,N, kelengkapan pengamatan, dan perbandingan model lama/baru pada data yang sah. Data asli tidak tersedia untuk sesi ini dan tidak dipakai.

### Langkah pengukuran yang disarankan (K15)

1. Petakan frekuensi setiap pasangan (P,N) dari fixture sintetis atau salinan data yang diberikan pemilik secara sah; jangan menulis data asli ke repo.
2. Bandingkan distribusi model V2 dengan rumus lama hanya untuk analisis, bukan untuk migrasi atau hitung ulang data lama (D26–D27 tetap berlaku).
3. Ukur khusus kasus batas: P+N kecil, semua positif, semua perhatian, dan sesi tanpa pengamatan. Laporkan persentase sesi yang tidak mendapat skor.
4. Rumus baru hanya diusulkan setelah hasil itu ada dan disetujui pemilik.

## 4. Batas

- Dokumen ini tidak mengubah `src/lib/engagement.ts`, `CaptureSession.tsx`, D26–D27, atau data lama.
- Tabel di §3 adalah konsekuensi matematis rumus, bukan penilaian tentang siswa.
- Pemetaan Opsi B belum diimplementasikan; menunggu pilihan pemilik.
