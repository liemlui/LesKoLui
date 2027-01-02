# ATURAN-AI — kontrak kerja, aturan, dan daftar keputusan pemilik

> **Sekilas.** Jenis: kontrak kerja. Status: berlaku. Untuk siapa: agen AI yang mengerjakan aplikasi ini, dan pemilik yang mengawasi.
> Baca kalau: sebelum mengerjakan apa pun, atau sebelum bertanya apa pun ke pemilik.
> **Aturan tertinggi:** kalau ada dokumen lain yang bertentangan dengan berkas ini, berkas ini yang menang.

---

## 1. Cara bekerja (menggantikan aturan lama yang membuat pekerjaan tercicil)

**Prinsip yang mengikat: waktu pemilik adalah komponen termahal di proyek ini.** Semua aturan di bawah ini adalah turunan dari prinsip itu, bukan kerapian belaka.

1. **Satu tugas dikerjakan sampai tuntas, lalu lapor satu kali.** Aturan lama "satu putaran satu langkah, lapor, berhenti" dicabut. Laporan per langkah membuat pemilik membayar berkali-kali untuk satu pekerjaan.
2. **Gate dijalankan sekali di akhir tugas**, bukan setiap langkah. Menjalankan ulang gate untuk perubahan yang sama adalah pemborosan, bukan kehati-hatian.
3. **Jangan mengulang test untuk membuktikan hal yang sama.** Kalau satu berkas uji merah padahal sendirian hijau, itu gagal karena beban kerja mesin. Catat satu baris, lanjutkan. Jangan menjalankan seluruh suite berkali-kali.
4. **Jangan menambah penjaga baru tanpa alasan yang menyentuh uang, data, atau regresi yang benar-benar pernah terjadi.** Penjaga yang sudah ada boleh dan sebaiknya disederhanakan. Penjaga yang menghambat perubahan yang jelas baik harus dibuang.
5. **Jangan bertanya ke pemilik untuk hal yang tidak mengubah uang, tidak mengubah perilaku pengguna, dan tidak menghapus data.** Putuskan sendiri, catat alasannya satu baris di riwayat tugas. Yang wajib ditanyakan hanya tiga hal itu.
6. **Angka mutakhir tidak ditulis di dokumen.** Tulis perintah cara mengukurnya. Angka yang disalin akan basi dan menyesatkan sesi berikutnya.
7. **Kalau menemukan pekerjaan yang belum selesai tapi tidak ada di daftar**, langsung tambahkan ke daftar dengan tanggal dan sumbernya. Jangan menunggu izin, dan jangan membiarkannya hilang.

---

### 1.1 Goal dan todos wajib dibuat setiap pekerjaan (keputusan pemilik 2026-10-11)

**Aturan ini wajib, bukan anjuran.** Pemilik memantau kemajuan dari pelacak yang hidup, bukan dari laporan lisan. Pekerjaan yang tidak punya goal dan todos **tidak meninggalkan jejak kemajuan yang bisa dibaca** — dan justru itu gunanya pelacakan bagi pemilik.

Setiap kali memulai sebuah pekerjaan, agen DSH **wajib**, sebelum menyentuh berkas apa pun:

1. **Membuat goal** dengan `create_goal` yang memuat sasaran konkret pekerjaan itu — bukan "mengerjakan tugas", melainkan hasil yang bisa diperiksa (mis. "menurunkan `Settings.tsx` menjadi ≤700 baris dan memasang sebelas fitur PK-009 beserta bukti gate-nya").
2. **Membuat daftar todos** yang memuat seluruh langkah pekerjaan itu sejak awal, satu todo per langkah yang bisa diselesaikan.

Ketentuan yang mengikat:

| Hal | Ketentuan |
|---|---|
| Cakupan "setiap pekerjaan" | Berikut **setiap** tugas dari `PEKERJAAN.md`, **setiap** butir di bagian 4, **setiap** permintaan pemilik yang mengubah berkas (termasuk perubahan dokumen), dan **setiap** penyelidikan yang berujung pada keputusan. Sekecil apa pun pekerjaannya. |
| Saat membuat | **Sebelum** langkah pertama dikerjakan, bukan sesudah. Goal dan todos yang dibuat di tengah pekerjaan tidak bisa dipakai memantau pekerjaan itu. |
| Saat memperbarui | Satu todo ditandai `completed` **segera** setelah langkahnya benar-benar selesai. Satu todo berstatus `in_progress` pada satu waktu; beberapa hanya bila langkahnya memang berjalan paralel. |
| Saat menemukan pekerjaan baru | Tambahkan todo-nya **pada putaran yang sama**, dan perbarui goal bila sasarannya ikut berubah. |
| Saat pekerjaan tuntas | **Wajib** menutup goal dengan `complete`. Goal yang dibiarkan terbuka setelah pekerjaannya selesai merusak pemantauan, karena ia tampak seperti pekerjaan yang masih berjalan. Setelah itu tutup todos yang tersisa — tidak boleh ada todo yang masih `in_progress`/`pending` pada pekerjaan yang sudah dilaporkan selesai. |
| Kalau tertahan | Tandai `blocked` **hanya** setelah penghambat yang sama bertahan tiga putaran berturut-turut, dan tulis penghambatnya secara konkret. Kesulitan, ketidakpastian, atau sisa pekerjaan **bukan** alasan `blocked`. |

**Ini tidak bertentangan dengan §1 butir 1** ("satu tugas dikerjakan sampai tuntas, lalu lapor satu kali"). Yang dilarang butir 1 adalah **melapor** per langkah kepada pemilik; yang diwajibkan di sini adalah **mencatat** kemajuan pada alat pelacak. Goal dan todos adalah alat pemantauan, bukan laporan, sehingga memperbaruinya **tidak** memerlukan izin pemilik dan **tidak** memutus pekerjaan.

**Kalau alatnya tidak tersedia, katakan apa adanya.** Bila sesi DSH tidak memiliki `create_goal`/`update_goal` atau `todo_write`, tulis itu di laporan sebagai batas kejujuran (bentuk laporan §8) dan jangan mengaku sudah melacak apa pun. Pekerjaan tetap dikerjakan; yang tidak boleh adalah mengklaim punya jejak pelacakan padahal tidak.

**Gate dua tingkat (menggantikan sistem empat tier lama):**

| Jenis perubahan | Yang dijalankan |
|---|---|
| Dokumen saja | `npm run check:docs` sekali |
| Kode biasa (satu sampai tiga berkas, tidak menyentuh uang) | `npx tsc -b` sekali di akhir tugas |
| Kode yang menyentuh uang, data tersimpan, atau lebih dari tiga layar | `npx tsc -b`, suite tes, dan `npm run build` masing-masing sekali di akhir tugas |
| Tampilan | Test Playwright dijalankan sekali per tugas besar, tidak per langkah |

Tidak ada kewajiban menjalankan `eslint` di setiap putaran. Jalankan sekali sebelum menutup tugas besar.

---

## 2. Integritas dokumen (aturan baru — memperbaiki kesalahan pembersihan dokumen)

**Kejadian nyata yang tidak boleh terulang.** Saat dokumen dirapikan beberapa waktu lalu, isi diringkas sampai butir pekerjaan yang belum selesai ikut hilang dari daftar. Contoh yang terbukti: tiga butir pekerjaan Keuangan (PK-002) — pembangun `financeRows` dan `financeOverview`, layar Keuangan menjadi satu layar dengan tiga blok tetap, dan tabel Rekap dari delapan kolom menjadi tiga kolom — hanya hidup di spesifikasi arsip dan tidak pernah muncul di daftar pekerjaan setelah penggabungan dokumen. Akibatnya pekerjaan itu hampir dinyatakan selesai padahal belum tersentuh.

**Aturan yang berlaku sekarang:**

1. **Jangan menghapus berkas dokumen.** Pindahkan ke `docs/arsip/`, dan tambahkan satu baris di peta pemindahan di `docs/arsip/README.md` yang menyebut berkas asal, berkas tujuan, tanggal, dan alasan. **Pengecualian:** arsip yang bukan informasi koding/aplikasi boleh dihapus — lihat §9 butir 4.
2. **Jangan meringkas isi yang masih dikerjakan.** Kalau dua dokumen digabung, setiap butir pekerjaan yang belum selesai wajib muncul di berkas tujuan. Isi yang sudah selesai boleh diringkas, tetapi wajib tetap punya jejak di bagian riwayat.
3. **Menutup butir tidak sama dengan menghapus barisnya.** Setiap butir yang ditutup meninggalkan satu baris riwayat berisi tanggal dan alasan.
4. **Kalau ragu apakah sesuatu masih dikerjakan, anggap masih dikerjakan.** Salah karena terlalu banyak pekerjaan di daftar jauh lebih murah daripada salah karena pekerjaan hilang dari daftar.

---

## 3. Berkas yang dilarang disentuh

Berkas berikut memuat rumus, teks keluar, atau data yang sudah dibekukan. Tugas apa pun dilarang mengubah isinya. Kalau sebuah tugas menuntut mengubahnya, tugas itu salah lingkup: berhenti dan laporkan.

- `src/db/db.ts`
- `src/lib/crypto.ts`
- isi fungsi `formatRupiah()`
- `src/lib/waBilling.ts`
- `src/lib/invoicePresentation.ts`
- `src/lib/engagement.ts` (pengecualian terbatas D26 untuk memindahkan `late` menjadi konteks dan menjaga snapshot skor; D27 untuk memisahkan skor sesi ke depan)
- `src/lib/finance.ts`
- `src/lib/financePipeline.ts`
- `src/lib/csv.ts`
- seluruh isi `src/template/`
- `STEP_META` di `src/screens/captureSession/constants.ts`
- prompt di `src/lib/aiClient.ts`

**Perbuatan yang dilarang tanpa keputusan pemilik:** menambah pustaka baru, mengubah `playwright.config.ts` atau `vite.config.ts`, mengubah jumlah langkah wizard dari enam, menghidupkan mode gelap, dan mengubah status integrasi berkelanjutan di GitHub. **Pengecualian yang sudah dibuka:** `playwright.config.ts` bagian `webServer` (D10) dan perubahan `vite.config.ts`/CI sesuai K29 (2027-01-03).

---

## 4. Keputusan pemilik yang sudah final

> **Kode:** pekerjaan memakai skema kanonik `PK-001`…`PK-999` (lihat [`REGISTER-KODE.md`](REGISTER-KODE.md)); kode keputusan pemilik (`B#`, `D#`, `K#`, `Q#`) tetap dipakai sebagai rujukan hukum dan tidak diganti.

Daftar ini adalah satu-satunya tempat keputusan pemilik dicatat. **Semua keputusan di sini sudah final dan tidak boleh ditanyakan lagi.** Kalau sebuah keputusan membuat pekerjaan menjadi sulit, yang berubah adalah cara mengerjakannya, bukan keputusannya.

### 4.1 Konstitusi produk

| Kode | Keputusan |
|---|---|
| B1 | Tarif dan rincian sesi di seluruh layar Murid ikut ditutup. Setiap layar murid wajib lewat `useMoneyVisible()`. |
| B2 | Uang tidak terkunci otomatis setelah lima menit. Sekali dibuka, berlaku selama aplikasi terbuka. Hanya tombol Kunci yang menutupnya. |
| B3 | Tombol Catat di Beranda mengisi murid, tanggal, dan jam. Jumlah langkah wizard tetap enam. Yang dihemat pengisiannya, bukan langkahnya. |
| B4 | Batas belanja AI tidak dipasang secara default. Kolomnya ada, kosong berarti tanpa batas. Kalau diisi dan terlampaui, tombol AI nonaktif dengan alasan yang terlihat. |
| Tetap | Wizard Catat Sesi dipertahankan bentuknya, hanya diperkuat. Navigasi tiga pintu ditambah satu aksi di dalam navigasi, tanpa tombol mengambang. Semua panggilan AI lewat modal biaya. Beranda tidak menampilkan uang sama sekali. |
| Tetap | Sesi boleh disimpan dari langkah lima maupun langkah enam, dan langkah enam tetap menawarkan Bukti. |
| Tetap | Papan pipeline dipertahankan, bukan dibubarkan, dan hidup di dalam blok "Perlu ditagih" di layar Uang. Tidak menambah blok keempat. |
| Tetap | Aplikasi terang saja secara permanen. Mode gelap tidak dihidupkan lagi. |
| Tetap | Peta tab layar Murid: Ringkas, Sesi, Progres, Proyek. Uang menjadi blok di dalam tab Ringkas. |
| Tetap | Fokus Android. Aturan ukuran huruf enam belas piksel untuk iOS tidak dipakai, ukuran dasar tetap lima belas piksel. |
| Tetap | Refactor terbatas dikerjakan tepat sebelum gelombang fiturnya, satu berkas besar per gelombang. |
| Tetap | Semua dialog konfirmasi memakai komponen internal, bukan `confirm()` atau `prompt()` bawaan peramban. |

### 4.2 Keputusan yang sudah diambil dan tetap mengikat pekerjaan hari ini

Keputusan lama bernomor Q1 sampai Q45 (2026-09-25 sampai 2026-10-04) sudah final seluruhnya. Yang masih menentukan pekerjaan hari ini sudah disalin ke bawah ini; daftar lengkapnya ada di tiga berkas arsip, yaitu `docs/arsip/GELOMBANG-1.md`, `docs/arsip/GELOMBANG-2.md`, dan `docs/arsip/RIWAYAT-PEKERJAAN-2026-10.md`.

| Hal | Keputusan |
|---|---|
| Urutan tugas Gelombang 3 | PK-001, PK-002, PK-003, PK-004, PK-005, PK-006, PK-007, PK-008, PK-009, PK-010. Tugas PK-004 dikerjakan sebelum PK-005 karena panel AI di Laporan membutuhkannya. |
| Letak berkas penguji tampilan | Folder `e2e-uiux/` dengan konfigurasi `playwright.uiux.config.ts`. |
| Cakupan perintah pemeriksaan kebocoran uang | Folder `src/screens/payments/` dikecualikan, karena isinya hanya bisa dirender setelah gerbang PIN lolos. |
| Ukuran sasaran sentuh | Empat puluh empat piksel untuk kontrol utama. Chip dan kontrol sekunder boleh dua puluh empat sampai tiga puluh enam piksel. |
| Batas waktu satu test Playwright | Enam puluh detik. Jangan dinaikkan lagi tanpa alasan terukur. |
| Integrasi berkelanjutan | **Aktif** — ditegaskan oleh K29 (2027-01-03, menegaskan izin 2026-12-29): `.github/workflows/ci.yml` berjalan di push/PR. Gate lokal tetap wajib dan tetap penjaga utama; jangan menonaktifkan/menghapus/mengubah workflow tanpa keputusan pemilik baru. |
| Nama berkas laporan | Nama murid dipertahankan di dalam nama berkas. |
| Folder usulan tampilan | `docs/mockups/` dipertahankan, tidak diarsipkan, paling tidak sampai tugas Laporan selesai. |
| Katalog topik mapel | Dikerjakan agen, bukan pengetahuan pemilik. Cari topik sebanyak mungkin, topik yang sama boleh dipakai lintas mapel yang serupa. |
| Verifikasi dua build aplikasi web progresif | Dikerjakan pemilik lewat Vercel. Bukan tugas agen. Jangan diangkat lagi. |
| Tampilan emoji | Dilonggarkan pada 2026-10-05. Emoji boleh dipakai kalau tampilannya bagus di HP pemilik. Ketidakkonsistenan antarperanti bukan masalah. Penjaga yang menuntut nol emoji tidak lagi wajib. |

> **Catatan 2027-01-03:** konflik antara baris lama "CI tidak diaktifkan" dan workflow yang ada sudah diputuskan pemilik: CI tetap aktif dan izin 2026-12-29 dicatat sebagai K29 di §4.18. Tidak ada perubahan pada workflow.

### 4.3 Keputusan pemilik 2026-10-05 (putaran terakhir)

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D1 | Tiga butir pekerjaan Keuangan yang hilang dari daftar tetap berlaku dan masuk daftar sisa: pembangun murni `financeRows` dan `financeOverview`, layar Keuangan menjadi satu layar dengan tiga blok tetap, dan tabel Rekap dari delapan kolom menjadi tiga kolom. | Sisa tugas Keuangan menjadi tujuh butir, bukan empat. Spesifikasi lengkapnya sekarang ada di `PEKERJAAN.md` bagian 3, tidak lagi hanya di arsip. |
| D2 | Tarif selalu mengikuti tarif dasar di profil murid. Murid per pertemuan ditagih ketika paket pertemuannya lengkap, misalnya delapan atau dua belas pertemuan. Murid per jam dihitung per jam dan ditagih bulanan. Nominal manual yang pernah diisi tutor adalah koreksi yang disadari dan tidak boleh tertimpa oleh perhitungan otomatis. | Perhitungan biaya saat sesi ditutup wajib memeriksa nominal manual sebelum menulis. Salah satu bagian kode saat ini mengabaikannya, dan itu harus dibetulkan. Pertemuan yang tanggalnya jatuh di antara dua bulan boleh ditagihkan pada salah satu bulan, dan tutor yang menentukan bulannya. |
| D3 | Alias mapel lintas kurikulum dibenahi dengan penyaringan yang tepat. | Mapel Nasional Informatika dan Penjaskes tidak boleh lagi memakai katalog ilmu komputer tingkat internasional. Dua puluh tiga peta alias yang ditandai skrip audit ditinjau seluruhnya, bukan sebagian. |
| D4 | Cakupan penjaga tampilan diperluas, dan perubahan warna atau token wajib meninggalkan catatan bahwa tampilan sudah dipatenkan. | Tab tagihan di layar Uang masuk daftar halaman yang dijaga. Setiap perubahan warna, token, atau ukuran yang disengaja dicatat di bagian riwayat tugas dengan alasan dan tanggal. |
| D5 | Katalog topik IB harus benar-benar diperiksa. Memakai kerangka silabus boleh. Lebih banyak unit data lebih baik daripada tidak punya data. | Katalog IB MYP dan IB DP tidak lagi berstatus belum diverifikasi. Kekurangan unit ditambah, bukan dikurangi. |
| D6 | Hierarki judul layar Keuangan memakai pilihan yang lebih mudah dibaca sesuai kaidah tampilan. | Satu judul induk ditambahkan, keenam kartu diturunkan satu tingkat, dan tampilan visualnya tidak berubah. |
| D7 | Emoji boleh dipertahankan kalau tampilannya bagus. | Kebijakan emoji dilonggarkan seperti tercatat di bagian 4.2. |
| D8 | Kegagalan test yang muncul hanya saat beban tinggi diperkuat penyebabnya, bukan dibiarkan. | Pemuatan data contoh dibuat berurutan supaya tidak berlomba dengan test. |

### 4.4 Cara menutup pertanyaan baru

Pertanyaan baru ke pemilik hanya sah untuk tiga hal: mengubah uang, mengubah perilaku pengguna, dan menghapus data. Di luar tiga hal itu, putuskan sendiri dan tulis alasannya satu baris. Pertanyaan yang sudah pernah dijawab tidak boleh diajukan lagi, termasuk dalam bentuk yang sedikit berbeda.

### 4.5 Keputusan pemilik 2026-10-14 (sesi verifikasi kolom biaya sesi)

> Ditambahkan sebagai bagian **baru di akhir §4** — bukan disisipkan di tengah — supaya nomor
> bagian yang sudah dirujuk dokumen lain (§4.1–§4.4, §5–§8) tidak bergeser. Jebakan penomoran
> ulang ada di §7.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D9 | **Memperbaiki durasi sesi tidak boleh menghapus nominal manual tutor.** Modal catatan sesi menampilkan catatan berisi kedua angka — nominal manual yang tetap dipakai dan perkiraan hitungan otomatis untuk durasi baru — beserta satu tombol untuk berpindah ke hitungan itu. | `updateSession` dan `updateSeriesSessions` menulis `cost` berpasangan dengan `costOverride` (bukan menghitung ulang lalu membuang nominalnya). Perilaku ini bertabrakan dengan perilaku lama pada TASK-10 L1 (arsip), yang karena itu **dicabut**: tes `sessionPricing.test.ts` yang dulu menuntut "durasi berubah → override dilepas" sekarang menuntut sebaliknya, dan sisi lainnya (sesi tanpa nominal manual tetap menghitung ulang) dijaga tes terpisah. Penjaga browser: `e2e/session-cost-manual.spec.ts`. |
| D10 | **`playwright.config.ts` boleh diperbaiki pada bagian `webServer`.** | Perintahnya menjadi `npx vite --port 5174 --strictPort`. Bentuk lama `npm run dev -- --port 5174 --strictPort` tidak pernah bisa jalan: npm menelan `--port` sehingga Vite membaca `5174` sebagai root direktori dan membalas 404 di semua permintaan. Ini keputusan yang membuka larangan §3 untuk satu baris itu saja — bukan izin mengubah konfigurasi lain. |

### 4.6 Keputusan pemilik 2026-10-15 (bentuk teks laporan + putusan atas temuan)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.5 dan §5–§8 tidak bergeser (jebakan §7).

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D11 | **"Isi Semua dengan AI" di laporan bulanan hanya menulis Ringkasan · Catatan Guru · Rencana depan — tidak menulis ulang catatan atau narasi sesi.** Alasan pemilik: *"orang tua juga males bacanya"*. | Tombol itu **tidak** memanggil `generateNarratives` lagi; narasi sesi tetap apa adanya. Tombol perkuat **Kutipan** dihapus dari layar. Batas panjang wajib: ringkasan **maks 4 kalimat**, catatan guru **maks 3 kalimat**, rencana **maks 3 prioritas**. |
| D12 | **Prompt di `src/lib/aiClient.ts` boleh diubah untuk menegakkan batas panjang D11** — dan hanya untuk itu. | Ini keputusan yang membuka larangan §3 untuk berkas itu **pada bagian `PANDUAN_RINGKASAN`, `PANDUAN_CATATAN_GURU`, dan `PANDUAN_RENCANA`**. Bukan izin mengubah prompt fitur lain (draft catatan, poles WA, analisis keuangan) tanpa keputusan baru. |
| D13 | **Satu butir daftar periksa manual = satu tanda.** Tanda yang sah hanya `✅` (ditutup dengan bukti) dan `⏭` (dilewati atas keputusan pemilik). | Tanda `⏳` **dihapus** dari daftar periksa. Kalimat penghitung ("dua puluh dua butir sudah bertanda") **dihapus** dari dokumen — penghitungnya mesin. Pemeriksa + self-test dipasang di `npm run check:docs`. |
| D14 | Butir **39** (reset total) tetap **dilewati** atas keputusan pemilik. Butir **42** pada 2026-10-15 tetap tanpa tanda karena bagian (b)-nya belum dibuktikan di perangkat; **pemilik melaporkan butir 42 LULUS pada 2026-12-11 (P5)**, tanda ✅ ada di `PEKERJAAN.md` §5 butir 42. | Jangan menjalankan reset total. Keduanya **tidak boleh ditanyakan lagi**; laporan pemilik 2026-12-11 menggantikan syarat pembuktian bagian (b) butir 42. |
| D15 | Temuan **dua mapel → daftar topik** dinyatakan pemilik **sudah sesuai**; yang diminta tinggal penjaganya. | Yang dikerjakan adalah **tes penjaga** (dua mapel → topik kedua mapel ikut muncul), bukan perbaikan perilaku. |
| D16 | **"Batalkan sesi" dan "Hapus" harus dibedakan jelas** di antarmuka — pemilik menyebut keduanya *"membinggungkan"*. | Teks akibat tiap aksi wajib menyebut bedanya: batalkan = tetap terlihat di riwayat, tidak masuk tagihan; hapus = hilang dari jadwal **dan** riwayat, tidak bisa dikembalikan. |
| D17 | Jadwalkan ulang **tidak** meneruskan nominal manual, tetapi **memberi tahu tutor** bahwa nominalnya dilepas (pilihan (b) pemilik). | `rescheduleSession` tidak meneruskan `costOverride`; konfirmasi menyebutnya lebih dulu. Dilarang mengubah angka yang ditagih tanpa pemberitahuan. |

**Putusan lengkap atas 25 butir temuan 2026-10-15** (A1–A8 · B1–B8 · C1–C9) beserta alasan dan keadaan pekerjaannya ada di [`KEPUTUSAN-PEMILIK-2026-10-15.md`](../arsip/KEPUTUSAN-PEMILIK-2026-10-15.md). Berkas itu yang dibaca sebelum bertanya; bagian ini hanya menegaskan yang mengikat.

### 4.7 Keputusan pemilik 2026-10-19 (kutipan laporan bulanan)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.6 dan §5–§8 tidak bergeser (jebakan §7).

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D18 | **Tombol "Perkuat AI" untuk Kutipan dipasang kembali** di panel Teks Laporan. Permintaan pemilik 2026-10-19: *"Perkuat kutipan di laporan bulanan. Atau isian tanpa ai."* Keputusan ini **menggantikan bagian D11 yang menghapus tombol Kutipan**; sisa D11 tetap berlaku. | Kutipan kembali punya tombol perkuat sendiri (satu panggilan kecil; keluarannya satu kalimat), di samping isian manual tanpa AI yang memang sudah ada. **"Isi Semua dengan AI" tetap tidak menulis kutipan**, dan batas panjang D11 (ringkasan maksimal 4 kalimat, catatan guru maksimal 3 kalimat, rencana maksimal 3 prioritas) tidak berubah. Penjaga `reportSessionUiContract.test.ts` dibalik: yang dijaga sekarang **adanya** tombol Kutipan, bukan ketiadaannya. |

### 4.8 Keputusan pemilik 2026-10-19 (istilah dokumen orang tua)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.7 dan §5–§8 tidak bergeser (jebakan §7).

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D19 | **Kata "tagihan" pada dokumen yang dilihat orang tua diganti** supaya tidak terasa seperti penagih pajak. Permintaan pemilik 2026-10-19: *"Biar lebih humanis, kata tagihan bisa di ganti jadi apa? saya tidak ingin semacam penagih pajak."* Keputusan ini **membuka larangan §3 untuk `src/lib/invoicePresentation.ts` pada `buildManualBillingText` saja** (dua baris: judul dan total). | Judul lembar/modal menjadi **"Rincian Les"**; "INFORMASI TAGIHAN" → **"KETERANGAN"**; "Sistem tagihan" → **"Cara hitung"**; "Bulan tagihan" → **"Bulan les"**; blok **"BIAYA LES"**; "TAGIHAN MANUAL" → **"BIAYA LES · TANPA SESI"**; status **"Belum dibayar"**; nama berkas ekspor **`rincian-les-…`**. **Layar internal tetap memakai "Tagihan"** (filter, pipeline, tombol batal paket). `waBilling.ts` tidak berubah — teks yang dikirimnya tidak memuat kata itu. Nominal dan perhitungan tidak disentuh. |

### 4.9 Keputusan pemilik 2026-11-06 (nominal saat jadwal pindah murid)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.8 dan §5–§8 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D20 | **Saat jadwal dipindah ke murid lain, tutor memilih nominal sesi: "Pakai tarif murid baru" (bawaan) atau "Pertahankan nominal manual".** Pemilik melaporkan sesi sudah pindah tetapi nominalnya masih memakai angka murid lama. | Pilihan **hanya muncul saat `studentId` benar-benar berubah** dan hanya menyentuh nominal bila tutor menyimpan. `costOverride` positif dipertahankan hanya lewat pilihan eksplisit "Pertahankan nominal manual"; pilihan tarif baru mengirim `costOverride: null` agar mesin menghitung ulang dari tarif pemilik baru. `null`, `undefined`, dan `0` **selalu berarti otomatis** — bukan nominal manual. Tidak ada perhitungan ulang massal atas data historis; invoice final/lunas tetap memakai mekanisme koreksi yang sudah ada. |

### 4.10 Keputusan pemilik 2026-12-11 (pembatalan, hapus murid, audit, kurikulum, dan kondisi sesi)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.9 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D21 | **"Batalkan sesi" tidak dicatat.** Pemilik: *"Sesi yang dibatalkan tidak perlu terlihat sih, sebab jadwal itu hanya plan… buat supaya justru tidak usah dicatat sehingga tidak menumpuk data di database."* | Sesi terjadwal yang dibatalkan **dihapus barisnya**, bukan ditandai `CANCELLED`. Jejak audit `session.cancel` tetap ditulis (satu baris kecil, bukan sesi). Sesi yang sudah masuk laporan **ditolak** untuk dibatalkan. Ini **mencabut** bagian D16 yang berbunyi "batal = tetap terlihat di riwayat"; D16 yang tetap berlaku hanya pembedaannya dari "Hapus permanen". |
| D22 | **Pembatalan masal** untuk liburan. Pemilik: *"malah mau ada fitur membatalkan masal atau lebih dari satu sesi sebab misal saya desember ini liburan… harus batalkan sesi satu satu setiap hari jadi melelahkan."* | Dua jalur sekaligus: **rentang tanggal** (semua sesi terjadwal di rentang) dan **pilih manual** per kotak centang. Satu aksi menghapus semuanya lewat `cancelSessions`, dengan konfirmasi jumlah sebelum menyimpan. |
| D23 | **Hapus murid tetap dua aksi terpisah.** Pemilik memilih "tetap ada hapus permanen, dengan PIN seperti sekarang". | "Nonaktifkan" memindahkan murid ke historis tanpa menghapus riwayat; "Hapus permanen" tetap menghapus sesi/laporan/tagihan setelah PIN, dan dialognya sudah mendaftar jumlah yang ikut terhapus. Tidak ada perubahan perilaku pada jalur ini. |
| D24 | **Dua temuan audit diperbaiki:** 86 peringatan "Field ekstra" palsu saat restore, dan batas galat per layar. Pemilik: *"Ya perbaiki"* dan *"Ya setuju"*. | `backupValidation` mengenali `curriculum`, `grade`, `school`, `studentPhone`, `billingSessionCount`. `App.tsx` memasang batas galat **per layar** berkey pathname, sehingga satu layar gagal tidak mematikan navigasi; batas global tetap ada sebagai jaring terakhir. |
| D25 | **Permintaan Science kelas 7 memakai Cambridge Lower Secondary Science (0893), bukan label IGCSE.** Pemilik memilih cakupan Lower Secondary dan menyetujui pilihan kurikulum baru bila diperlukan (jawaban 2026-12-11). | Cambridge Lower Secondary menjadi pilihan kurikulum terpisah dengan mapel Science (0893) dan Stage 7. Jangan menaruh kerangka Stage 7 di bawah Cambridge IGCSE Combined Science (0653). Enam strand awal boleh dipakai sebagai indeks awal dari halaman kurikulum publik; jangan mengklaimnya sebagai cakupan lengkap learning objectives Stage 7. |
| D26 | **Telat dan pulang lebih awal hanya konteks, bukan sinyal skor; pilihan mood dan situasi ditambah.** Pemilik menyetujui daftar chip dan kebijakan snapshot pada 2026-12-11. | Enam indikator depan dikelompokkan empat positif lalu dua perhatian; sebelas indikator engagement lain tetap berbobot seperti sebelumnya. `late` lama tetap tersimpan dan ditampilkan sebagai konteks, tetapi tidak membentuk skor baru; data lama tanpa snapshot dihitung ulang tanpa `late`. Skor tersimpan tetap dipakai sampai tutor mengubah indikator, perilaku, atau respons akademik pada koreksi eksplisit. `MOODS` menambah **Cemas** dan **Frustrasi**. `SITUASI_CHIPS` menambah **Telat**, **Pulang lebih awal**, **Ada kegiatan sekolah**, dan **Ada acara dengan teman**; **Ada acara keluarga** sudah tersedia. |
| D27 | **Skor keterlibatan dipisahkan dari bukti pemahaman materi; model baru hanya untuk sesi ke depan.** Pemilik menyetujui model dan ruang lingkup berkas pada 2026-12-11: *"Data lama biarkan, terutama yang sudah masuk sesi sungguhan. Skor baru hanya untuk kedepannya aja."* | Skor keterlibatan memakai sinyal langsung saja: `P` = jumlah `prepared`, `focused`, `activeAsking`; `N` = jumlah `drowsy`, `playingPhone`, `restless`, `offTask`. Jika `P+N=0`, tidak ada skor; selain itu skor = `round(1 + 9 × (P+1)/(P+N+2), 1)`. `quickLearner`, `needsRepetition`, `hwMissed`, jeda toilet, mood, konteks telat/pulang awal, `responseTag`, dan tag perilaku tidak ikut rumus. Pemahaman ditampilkan memakai label `responseTag` apa adanya, tanpa dipetakan menjadi angka; nilai aktual tetap terpisah dan tidak digabung ke skor. Laporan bulanan menampilkan kedua dimensi per sesi, cakupan skor keterlibatan, dan sebaran tag pemahaman; tidak ada skor gabungan. Tidak ada backfill, hitung ulang otomatis, atau upgrade model pada sesi lama; koreksi manual terhadap sesi lama tetap mengikuti D26 dengan model lamanya. Hanya sesi baru setelah rilis yang memakai model baru. Pengecualian §3 dibuka terbatas untuk C3 pada `src/lib/engagement.ts`, `src/db/types.ts`, `src/screens/monthlyReport/useReportData.ts`, `src/screens/MonthlyReport.tsx`, `src/template/types.ts`, dan `src/template/layouts/classic.tsx`, `visual.tsx`, `helpers.tsx`, `modern.tsx`, `analytic.tsx`; cakupan dashboard dan koreksi sesi diperluas terbatas oleh D28; berkas terlarang lain tetap tertutup. |
| D28 | **Perluasan ruang lingkup C3 untuk konsistensi dashboard dan koreksi sesi.** Pemilik menyetujui perluasan pada 2026-12-11. | Pengecualian §3 untuk D27 juga mencakup `src/screens/StudentDetail.tsx`, `src/screens/studentDetail/EvidenceCard.tsx`, `src/screens/studentDetail/EngagementSummary.tsx`, `src/screens/studentDetail/SessionDetailModal.tsx`, dan `src/screens/monthlyReport/ReportStatusPanel.tsx` beserta tes fokus terkait. Batas D27 tetap berlaku: data lama tidak dimigrasi atau dihitung ulang otomatis, dan angka keterlibatan tidak dicampur antar-model. |

### 4.11 Keputusan pemilik 2026-12-11 (gaya catatan sesi AI dan skor)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.10 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| D29 | **Catatan sesi AI memakai satu gaya Rapikan; AI tidak membuat atau menaksir skor.** Pemilik memilih Rapikan, menyetujui penggunaan nilai prediksi yang telah diisi tutor hanya sebagai fakta, dan memberi izin terbatas membuka prompt yang disebut di bawah. | Pemilih Rapikan/Perluas/Ringkas dihapus; catatan singkat memakai konteks sesi yang tersedia tanpa mengarang fakta. `predictedGrade` boleh diulang persis sebagai prediksi tutor; AI dilarang membuat, menghitung, menaksir, atau memproyeksikan skor/nilai. Skor numerik `engagementScore` tidak dikirim ke draft AI; indikator pengamatan tetap menjadi konteks. Pengecualian §3 dibuka hanya untuk prompt dan pembentukan payload di fungsi `draftShortNote()` pada `src/lib/aiClient.ts` (bagian "Draft catatan singkat sesi"); prompt fitur AI lain tetap tertutup. |

### 4.12 Keputusan pemilik 2026-12-13 (lanjutan — integritas tagihan dan jalan keluar)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.11 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| K1 | **Hanya tagihan otomatis UNPAID (termasuk yatim) yang boleh dibatalkan lewat pintu biasa; tagihan manual tidak disentuh.** Dua tagihan PAID ditampilkan berdampingan; bila uangnya hanya diterima sekali, tutor boleh mengoreksi salah satunya dengan PIN + audit. **Tanpa status “void”.** | Pintu normal menolak PAID/manual. Pintu **Koreksi duplikat** hanya berlaku saat ada >1 tagihan untuk satu laporan, tidak untuk manual, dan menolak yatim PAID. Koreksi menghapus baris terpilih dengan snapshot; pemulihan ditolak bila masih ada tagihan lain untuk laporan yang sama. Snapshot yatim menyimpan payment lengkap dan bisa dipulihkan dengan konfirmasi khusus. |
| K2 | **Laporan lama tanpa `status` dimaterialkan menjadi final eksplisit** saat tagihan pertama diterbitkan (A) atau saat tagihan legacy dibatalkan (B), masing-masing dalam satu transaksi + audit. | Bila penjaga tumpang-tindih menolak, seluruh operasi batal dan pesan menyebut laporan yang bentrok. Dialog B menyatakan laporan tetap final, bukan kembali draft. Status tidak ditulis bila tutor memilih “sudah tercakup” atau membatalkan keputusan. |
| K3 | **“Tetap tagihkan” pada no-show hanya untuk murid paket.** No-show lama murid bulanan yang ditandai tagih tetapi belum tercakup tagihan mana pun ditampilkan sebagai daftar **“periksa dulu”**. | Cakupan berarti dirujuk Payment melalui laporan; laporan draf atau laporan tanpa tagihan tidak menutupi. Daftar dengan nominal berada di Keuangan (di balik PIN), bukan di Beranda. Tidak ada penagihan otomatis baru. |
| K4 | **Nominal di Riwayat Aktivitas disamarkan saat uang terkunci dan ditampilkan setelah PIN; data audit tetap utuh.** | Baris audit baru tidak menulis angka mentah ke teks; baris lama diredaksi saat tampil. Viewer masuk cakupan penjaga uang. |
| K5 | **Perawatan foto otomatis dan manual melewati sesi yang dirujuk laporan final**, memakai helper status yang sama dengan layar laporan; jumlah yang dilewati ditampilkan. | `reportStatus()` dipakai, sehingga laporan statusless ikut dilindungi. Laporan draf tidak dilewati. |
| K6 | **Skema tetap v16.** Pembuatan tagihan memeriksa `reportId` yang sudah ada di dalam transaksi yang sama. Nominal/periode hanya diselaraskan untuk otomatis UNPAID; PAID/manual tidak berubah. Bila ada tagihan manual/PAID belum terhubung untuk murid+bulan yang sama, **jangan** membuat tagihan baru tanpa pilihan tutor: (a) sudah tercakup, (b) buat tagihan terpisah. | >1 tagihan untuk satu `reportId` ditolak dan diarahkan ke Koreksi duplikat. Opsi (a) tidak menautkan `reportId`; penautan adalah aksi terpisah yang menjelaskan dampaknya dan hanya mengisi `reportId` tanpa mengubah nominal/status/periode. Tidak ada unique index. |
| K7 | **Pemulihan paket menolak bila durasi, tanggal, biaya, murid, atau status sesi berubah, dan menyebut sesi yang berubah.** | Snapshot baru menyimpan rincian sesi. Snapshot lama: pakai rincian laporan bila ada; bila tidak, hanya total jam/biaya yang diperiksa dan pemulihan tetap wajib konfirmasi khusus yang menyebut apa yang tidak bisa diperiksa. Tidak ada pemulihan diam-diam hanya karena totalnya sama. |

Pengecek baca-saja untuk populasi data nyata (tagihan dobel, yatim, laporan statusless bertagihan, tagihan manual/PAID belum terhubung) ada di `.design-audit/audit/2026-12-13/read-only-integrity-check.js`; skrip itu tidak menulis ke IndexedDB.

### 4.13 Keputusan pemilik 2026-12-15 (tindak lanjut temuan audit, atribusi topik, dan katalog)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.12 dan §5–§9 tidak bergeser. Kode K8–K17 melanjutkan K1–K7; kode `D30`–`D33` di `docs/arsip/CHECKLIST.md` adalah label lama daftar fitur dan tidak dipakai untuk keputusan ini.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| K8 | **PK-107 ditutup dengan keadaan sekarang.** | Transaksi pembuatan tagihan, uji dua tab, dan Koreksi duplikat ber-PIN dianggap cukup. Tidak ada perubahan skema, tidak ada unique index, dan duplikat lama tidak dibersihkan otomatis. |
| K9 | **PK-104: perbaiki teks mati; jangan membangun fitur laporan susulan sekarang.** | Rujukan “Tutup Bulan” dan janji “laporan susulan” yang tidak punya produsen harus dihapus dari UI/komentar dan diganti dengan penjelasan jalur yang benar-benar ada. `supplementalForReportId` tidak diberi produsen baru. |
| K10 | **PK-108: perbaiki aging piutang lewat pemanggil, bukan `finance.ts`.** | `TagihanTab` dan pemanggil UI lain mengirim `todayWIB()` ke `invoiceAgeDays`; `src/lib/finance.ts` tetap tidak disentuh. Tidak ada perubahan nominal. |
| K11 | **PK-109: tambah `confirmedAt` opsional dan audit finalisasi untuk laporan baru.** | Hanya laporan yang baru difinalkan setelah perubahan ini yang mendapat `confirmedAt` dan jejak audit finalisasi; tidak ada backfill atau pengisian ulang laporan lama. `payment.issue` yang sudah ada tetap berlaku. |
| K12 | **D5: katalog IB tetap berstatus belum terverifikasi.** | Jangan menyebut katalog IB terverifikasi terhadap panduan resmi sampai benar-benar dicocokkan dengan sumber resmi yang tersedia. Tidak ada perubahan data katalog IB dari keputusan ini. |
| K13 | **PK-002 butir 2: tambah pemilih sub-layar Keuangan permanen di layar utama.** | `/payments` utama mendapat pemilih sub-layar; navigasi, tata letak, dan ukuran sentuh harus diukur dengan tes tampilan tanpa melanggar keputusan tampilan final. |
| K14 | **Pemetaan ulang langkah kondisi: susun opsi dulu tanpa mengubah skor.** | Agen menyiapkan beberapa opsi pemetaan dan konsekuensinya; belum ada perubahan urutan, label, atau perhitungan skor sampai pemilik memilih. |
| K15 | **Keadilan skor: ukur dulu sebelum mengusulkan rumus baru.** | Tidak ada perubahan rumus D27 tanpa pengukuran yang dapat dipertanggungjawabkan; data asli hanya boleh dipakai bila tersedia sah dan tidak diubah. |
| K16 | **Pisahkan atribusi topik Nasional dari level internasional/MYP.** | Topik berlabel internasional/MYP tidak boleh tercampur pada hasil mapel Nasional; pembersihan peta alias/indeks harus mempertahankan topik Nasional yang sah dan diuji. |
| K17 | **Tambah seluruh pasangan katalog Cambridge yang resmi ada.** | Dari daftar awal 40, verifikasi menemukan **35 pasangan dengan silabus resmi** (IGCSE 16, O Level 6, AS/A Level 13); kelima entri O Level tanpa silabus resmi dihapus dari pilihan mapel, dan tiga kode dikoreksi (IGCSE Commerce 0715, IGCSE Psychology 0266, O Level History 2147). Semua topik harus punya sumber silabus resmi yang dapat ditelusuri; jangan mengarang topik atau kode. |

### 4.14 Keputusan pemilik 2026-12-15 (lanjutan — Opsi B Kondisi, simulasi 45, katalog, dan penerimaan pengujian)

> Bagian **baru di akhir §4**, bukan sisipan. Melanjutkan keputusan K1–K17; nomor §4.1–§4.13 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| K18 | **K14: Opsi B — langkah Kondisi diringkas menjadi tiga blok.** | (1) **Pengamatan skor**: tujuh sinyal yang dihitung D27 (tiga positif `prepared`/`focused`/`activeAsking`; empat perhatian `playingPhone`/`drowsy`/`restless`/`offTask`), **tanpa angka bobot** di tombol. (2) **Konteks sesi**: kondisi les, suasana hati, Situasi Hari Ini + catatan bebas — tidak mengubah skor. (3) **Pemahaman & tindak lanjut**: `Pemahaman Materi` (label `responseTag`), Fokus Perbaikan Berikutnya, label perilaku, dan empat pengamatan tambahan (`quickLearner`, `needsRepetition`, `hwMissed`, `bathroomBreaks`) yang tetap tersimpan tetapi tidak dihitung D27. Skor, bobot, data lama, dan skema tidak berubah; jumlah langkah wizard tetap enam. |
| K19 | **K15: ukur dulu; jangan ubah rumus D27 atau menghitung ulang skor historis.** | Rumus D27 tetap: `P` tiga sinyal positif, `N` empat sinyal perhatian, `round(1 + 9 × (P+1)/(P+N+2), 1)`, tanpa skor bila `P+N=0`. Pengukuran keadilan atas sebaran alami belum dapat disimpulkan tanpa data yang representatif; data lama tidak dimigrasi/backfill. |
| K20 | **45-A/45-B: pemilik meminta simulasi kejadian pindah murid; bila pengujian berhasil, dinyatakan berhasil dan pemilik akan mengajukan revisi bila gejalanya terulang.** | Simulasi memakai data sintetis, tanpa meminta atau memakai data pribadi pemilik; tidak ada perubahan data historis. Bila kelak gejala terulang, buka kembali dengan bukti sesi saat itu. Bentuk B hapus-lalu-buat tidak dipakai tanpa reproduksi. |
| K21 | **D5: katalog IB tetap "belum terverifikasi".** | Tidak ada klaim verifikasi terhadap panduan resmi; tidak ada perubahan data katalog IB. |
| K22 | **Cambridge Lower Secondary Science (0893) Stage 7: terima katalog awal enam strand.** | Jangan mengklaim cakupan lengkap learning objectives per Stage sampai sumber resmi tersedia. |
| K23 | **Katalog tangkapan layar: rapikan; hapus PNG yang tidak lagi dihasilkan spec; katalog tetap dilacak git.** | Katalog promosi (`e2e/screenshot-katalog.spec.ts`) dan pratinjau layout tetap dijaga. Project `mobile-dark` tidak dihidupkan kembali. |
| K24 | **Pengujian oleh pemilik dianggap sudah berhasil; kekurangan akan diajukan sebagai revisi.** | Butir manual **45** ditutup atas pernyataan/penerimaan pemilik 2026-12-15, bukan klaim pengujian perangkat oleh agen. Penerimaan ini tidak menghapus catatan kegagalan 2026-12-11 dan tidak membuka kembali pekerjaan tanpa laporan gejala baru. |

### 4.15 Keputusan pemilik 2026-12-15 (lanjutan — PK-113, D8, backlog audit, K15, D5, Lower Secondary Stage 7)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.14 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| K25 | **D5: katalog IB diperiksa terhadap kerangka resmi yang tersedia publik dan unit yang kurang ditambahkan.** | Verifikasi berhenti di tingkat daftar mapel, kelompok, dan unit/tema resmi (halaman kurikulum IB + Subject Brief publik): Biologi DP 2025 (4 tema + Experimental programme), Kimia DP 2025 (6 komponen), Fisika DP 2025 (tema A–E), lima Bahasa B (5 tema resmi), dan TOK (core theme, 5 optional themes, 5 areas of knowledge). Unit lama tetap dipertahankan. Panduan lengkap berbayar (Programme Resource Centre/IB Store) tidak diakses; MYP tidak menetapkan daftar topik; tidak ada klaim setiap sub-topik lengkap. Sumber: `docs/kerja/SUMBER-KATALOG-IB-2026-12-15.md`; penjaga `src/__tests__/ibCatalogD5.test.ts`. |
| K26 | **K15: pengukuran sebaran alami dijalankan pada ekspor sah yang tersedia; rumus D27 tidak diubah.** | Pengukuran atas `leskolui-data-2026-08-23.csv` (agregat saja; berkas tidak di-commit): 1.237 sesi, 84 DONE, 77 berskor (3–10, rata-rata 8,468). Ekspor itu tidak memuat indikator P/N, sehingga frekuensi (P, N) tidak dapat diukur dan keadilan D27 belum dapat disimpulkan; tidak ada backfill/migrasi. Alat ukur: `scripts/measure-k15.mjs` (self-test OK); laporan: `docs/kerja/PENGUKURAN-SEBARAN-ALAMI-K15-2026-12-15.md`. |
| K27 | **Kelengkapan learning objective Cambridge Lower Secondary Science Stage 7 dipasang dari Curriculum Framework 0893 (September 2020).** | Seluruh 72 learning objective Stage 7 (19 TWS · 11 Biology · 18 Chemistry · 11 Physics · 8 Earth and Space · 5 Science in Context) ada di katalog dengan kode resmi. Stage 8/9 belum dipasang. Sumber: `docs/kerja/SUMBER-KATALOG-LOWER-SECONDARY-SCIENCE-2026-12-15.md`; penjaga `src/__tests__/topicCoverage.test.ts`. |
| K28 | **PK-113, D8, backlog audit 2026-10-01, dan e2e penuh dituntaskan atas instruksi pemilik 2026-12-15.** | PK-113 mendapat tes regresi repo total 0 (`invoiceIntegrity.test.ts`). D8 ditutup dengan antrean serial `src/dev/seedQueue.ts`: pemanggilan seed berikutnya menunggu yang sebelumnya selesai, sehingga `await` berarti data selesai ditulis. Backlog audit ditriase ulang dan tidak ada temuan audit yang tersisa terbuka (`TRIASE-BACKLOG-AUDIT-2026-10-01.md`). E2E penuh dijalankan dan hasilnya dicatat di riwayat; tangkapan layar yang berubah dipulihkan sebelum commit. |

### 4.16 Keputusan pemilik 2026-12-28 (F12-A kunci localStorage reset, F7-A pipeline paket lintas bulan)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.15 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| F12-A | **"Hapus Semua Data" membersihkan cache/rahasia aplikasi di `localStorage`, tetap menyimpan kata sandi enkripsi backup.** | `jalankanResetSemuaData()` menghapus `RESET_LOCAL_STORAGE_KEYS` di `src/screens/settings/dangerZoneActions.ts`: pengingat backup terakhir, `leskolui_relay_secret`, `leskolui_drive_auto`, `leskolui:ai-pricing:v1`, `leskolui:ai-kurs:v1`, `leskolui-last-seen-version`, `leskolui_nag_snooze_until`, `leskolui_install_snooze_until`, `leskolui_update_dismissed_until`, `attention_inbox_collapsed`, `pin_lockout`. `leskolui_drive_pass` dan `leskolui_pin_reset_pending` dipertahankan; teks `DangerZoneSection.tsx` wajib sama dengan perilaku. |
| F7-A | **Papan pipeline mengenali laporan/tagihan paket lintas bulan.** | Pengecualian §3 dibuka terbatas hanya untuk `buildStudentPipeline` di `src/lib/financePipeline.ts`: laporan dikenali bila `month` sama atau `sessionIds`-nya beririsan dengan sesi billable bulan terpilih; tagihan dikenali bila `month` sama atau `reportId`-nya milik laporan itu. Murid bulanan/manual tidak berubah; tanpa perubahan skema/UI. |

### 4.17 Keputusan pemilik 2026-12-30 (audit laporan → distribusi → invoice → pelunasan)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.16 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| M1 | **Nilai uang laporan dan invoice harus sama.** | Invoice otomatis UNPAID lama yang diadopsi untuk sebuah laporan mengikuti `report.totalCost`; tagihan manual/PAID tetap tidak diubah otomatis (K6). |
| M2 | **Dokumen invoice orang tua boleh memuat nomor invoice dan tanggal terbit; jatuh tempo tidak perlu dicetak.** | Baris internal "Status laporan" dihapus dari dokumen orang tua. Nomor invoice deterministik dari bulan + ID (`INV-YYYYMM-XXXXXX`); tanggal terbit dari `createdAt` (WIB) bila ada. `invoicePresentation.ts` dan `waBilling.ts` tidak diubah. |
| M3 | **Yang sudah lunas itu sah dan tidak bisa diubah.** | Laporan yang tagihannya PAID tetap tidak bisa dibuka kunci. "Tandai sudah dibagikan" meminta konfirmasi dan menulis audit `report.share`; setelah ditandai, teks & tampilan terkunci. |
| M4 | **Ekspor laporan hanya setelah final.** | Tombol JPG/PNG/PDF tidak tampil untuk draft dan `doExport` menolak draft. Ekspor tetap tidak menandai "sudah dibagikan". |
| M5 | **Gerbang layar uang sudah cukup.** | Aksi di dalam `/payments` (tandai lunas, ubah nominal, terbitkan invoice) tidak perlu PIN ulang; PIN tetap untuk batal/hapus/pulihkan/jatuh tempo/buka kunci laporan. |
| M6 | **Biaya AI tidak perlu dicatat dari token nyata.** | Pencatatan tetap memakai perkiraan (`ai.call`), tetapi hanya sekali per panggilan sukses: kegagalan/offline tidak mencatat biaya, dan jalur Catat Sesi tidak dicatat ganda oleh `useAiAction`. |
| M7 | **Pembayaran pasti pas.** | Tidak perlu dukungan pembayaran sebagian, cicilan, lebih bayar, atau alokasi lintas invoice; model `Payment` tetap `UNPAID|PAID`. |
| Tetap | **Temuan audit 2026-12-30 yang tidak menyentuh keputusan di atas diperbaiki sebagai bug.** | Guard pemulihan invoice (laporan harus masih final & periode/total sama; murid masih ada untuk semua jenis), `markSessionDone` menolak sesi non-terjadwal/final, `paidAt` ISO dinormalkan ke WIB, `costOverride: 0` dianggap otomatis saat reprice, Teks Laporan shared gagal dengan pesan, nama berkas Rincian Les dibersihkan, validasi backup memeriksa status laporan/pembayaran. |

### 4.18 Keputusan pemilik 2027-01-03 (penegasan izin 2026-12-29: CI, penjaga build, `vite.config.ts`)

> Bagian **baru di akhir §4**, bukan sisipan — nomor §4.1–§4.17 dan §5–§9 tidak bergeser.

| Nomor | Keputusan | Akibat yang mengikat |
|---|---|---|
| K29 | **CI GitHub tetap aktif; izin pemilik 2026-12-29 untuk CI, penjaga build, dan perubahan `vite.config.ts` (precache/ikon PWA) dicatat resmi di kontrak.** Pemilik memilih opsi B atas laporan audit 2027-01-02. | `.github/workflows/ci.yml` tidak dihapus/dinonaktifkan: dua job (lint+test+build+audit+docs, e2e) berjalan di push/PR `main`/`master`. Gate lokal tetap wajib dan tetap penjaga utama. `scripts/verify-production-build.mjs`, `verify-bundle-budget.mjs`, `check-version-sync.mjs` dan `vite.config.ts` (precache/ikon PWA) boleh dirawat atas dasar izin 2026-12-29; perubahan `vite.config.ts` di luar precache/ikon, atau perubahan workflow di luar perawatan rutin, tetap butuh keputusan pemilik. Kegagalan CI karena tagihan/akun GitHub adalah tugas pemilik. |

---

## 5. Fakta kode yang mengikat

- Skor sesi dihitung dari indikator yang terisi, dan penyebutnya disebutkan di antarmuka. Sesi tanpa indikator tidak dihitung.
- Uang tidak pernah ditampilkan di Beranda. Bukan disamarkan, tetapi tidak ada barisnya.
- Perhitungan tagihan, ekspor CSV, dan total laporan yang sudah difinalkan dibekukan. Perubahan tampilan tidak boleh mengubah angkanya.
- `costOverride` adalah pernyataan eksplisit tutor dan tidak boleh dihitung ulang oleh mesin — **termasuk saat durasi sesi diubah.** `updateSession` dan `updateSeriesSessions` mempertahankan nominal manual dan menulis `cost` berpasangan dengannya; yang dilepas hanya sesi yang memang tidak punya nominal manual. Untuk kembali ke hitungan otomatis, tutor melepasnya sendiri lewat `costOverride: null` (tombol "↺ Pakai hitungan otomatis" di modal catatan sesi). **Saat pemilik sesi berganti**, pilihan eksplisit D20 menentukan: tarif murid baru (bawaan) melepas override, sedangkan "Pertahankan nominal manual" membiarkannya. `null`/`undefined`/`0` tidak pernah dianggap nominal manual.
- `rateSnapshot` adalah tarif yang menempel pada sesi dan menentukan angka akhir saat sesi ditutup.
- Versi aplikasi dibaca dari `package.json`. Catatan perubahan dibaca dari `src/lib/version.ts`.

---

## 6. Perintah yang dipakai di mesin ini

Jalankan dari folder `les-ko-lui`.

```
npx tsc -b                    pemeriksaan tipe
npm run test:sandbox          seluruh suite tes, cara resmi di mesin ini
npm run build                 membangun aplikasi, keluaran dist/sw.js
npm run check:docs            memeriksa fakta dan tautan dokumen
npm run measure loc           mengukur jumlah baris berkas besar
npm run e2e                   test tampilan, butuh izin sandbox penuh
npm run e2e:uiux              penjaga tampilan, butuh izin sandbox penuh
```

> **`npm run release-check` tidak ada di `package.json` dan tidak pernah ada di riwayat git.** Perintah itu dicantumkan di berkas ini dan di laporan TASK-06 sebagai gate yang lulus. Artinya gate itu **tidak bisa dibuktikan pernah berjalan**. Rilis di repo ini memang dikerjakan manual atas tiga berkas sekaligus: `package.json` (versi), `src/lib/version.ts` (entri `CHANGELOG`), dan `docs/RIWAYAT-RILIS.md` (baris riwayat rilis). Kalau konsistensi ketiganya mau dijaga mesin, itu **penjaga baru** — dan §1 butir 4 melarang menambah penjaga tanpa keputusan pemilik. Sampai ada keputusan, jangan mengutip `release-check` sebagai bukti gate.
>
> **Catatan 2027-01-03:** `scripts/check-version-sync.mjs` sudah ada dan dipanggil `npm run build` sejak v1.138.0; izinnya kini tercatat di §4.18 (K29). `release-check` tetap tidak ada dan tidak boleh dikutip.

**Lingkungan sandbox.** Di mesin ini Vite memanggil perintah sistem lewat pipa yang dilarang sandbox, sehingga `npm test`, `npm run test:sandbox`, dan `npm run build` gagal dengan galat `spawn EPERM` sebelum satu tes pun berjalan.

Jalan keluarnya sudah tersedia di repo: berkas shim **`.dsh-vitest-shim.cjs`** di **akar folder induk** (`Private Tutor/`), dipanggil dari dalam `les-ko-lui/` lewat jalur relatif. Cukup satu pemanggilan PowerShell:

```powershell
$env:NODE_OPTIONS = "--require=../.dsh-vitest-shim.cjs"
npm run test:sandbox
```

Dua jebakan yang sudah memakan waktu: (a) jalur absolut Windows **gagal** karena `NODE_OPTIONS` memakan garis miring terbalik (`Cannot find module 'C:Userslieml…'`) — pakai jalur relatif; (b) shim harus dipasang di dalam proses PowerShell yang sama dengan perintah npm-nya, karena `NODE_OPTIONS` hanya berlaku selama proses itu.

Yang tetap butuh izin sandbox penuh dan tidak bisa disiasati: `npm run e2e`, `npm run e2e:uiux`, dan `git push`.

**Akhir baris berkas wajib LF.** Jangan membiarkan satu berkas bercampur CRLF dan LF.

---

## 7. Jebakan yang sudah pernah memakan waktu

- Perintah `git commit` kadang mencetak sukses tetapi keluar dengan kode satu karena git menulis peringatan ke saluran galat. Commit-nya berhasil. Buktikan dengan melihat riwayat, jangan mengulang commit.
- Perintah `npm run e2e` menulis ulang berkas gambar tangkapan layar yang ikut dilacak git, dan membuat berkas gambar baru. Pulihkan setelah selesai dan pastikan tidak ada yang ikut terkirim.
- Keluaran PowerShell bisa menampilkan teks beraksen sebagai karakter rusak karena membaca UTF-8 sebagai ANSI. Untuk menilai apakah sebuah berkas benar-benar rusak, ukur byte-nya, jangan menilai dari tampilan.
- Blok JSX kondisional ditutup pada baris terpisah. Memotong blok besar dengan penggantian teks sederhana menghasilkan penutup ganda. Pakai skrip pemotong yang memeriksa bentuk sebelum memotong.
- Baris tabel markdown jangan disunting dengan jangkar pendek. Jangkar harus satu baris utuh, dan teks pengganti tidak boleh memuat teks jangkar.
- Berkas `.mjs` dan `.cjs` untuk alat bantu ditaruh di `.design-audit/`, yang tidak dilacak git. Jangan ditaruh di folder sementara.
- **Menomori ulang bagian sebuah kontrak bisa memutus rujukan nomor bagian di dokumen lain.** Revisi berkas ini 2026-10-07 meniadakan §0, §2.1, §2.2, §2.3, §6.1–§6.4, dan §9 yang dulu ada; enam rujukan di dokumen lain langsung menunjuk bagian yang tidak ada lagi. **Kalau menomori ulang, perbaiki seluruh rujukan nomor bagiannya pada putaran yang sama.** `npm run check:docs` **tidak** memeriksa hal ini: gate itu hanya menguji tautan `.md`, bukan nomor bagian atau nama jangkar.
- **`npm run dev -- --port 5174 --strictPort` tidak pernah memakai port yang diminta.** npm menelan `--port` (peringatannya: *Unknown cli config --port*), sehingga Vite menerima `5174` sebagai **root direktori**: server tetap menyala dan tetap mencetak `Local: http://localhost:5174/`, tetapi setiap permintaan dibalas **404** dengan halaman kosong dan `window.seedDummy` tidak ada. Gejalanya menipu — terbaca seperti aplikasi yang rusak, padahal servernya salah melayani. Sudah diperbaiki di `playwright.config.ts` (§4.5 D10). Untuk menjalankan sendiri: `npx vite --port <port> --strictPort`. **Sebelum menyalahkan aplikasi, buktikan servernya** (`GET /` harus 200 dan memuat `<!doctype html>`).
- **Jangan menjalankan dev server kedua di repo yang sama tanpa memisahkan `cacheDir`.** Keduanya berbagi `node_modules/.vite`; server yang sedang jalan lalu mulai membalas `504 (Outdated Optimize Dep)` dan halaman menampilkan "Ada yang tidak beres — Failed to fetch dynamically imported module". Pakai server yang sudah jalan, atau jalankan instance terpisah dengan `cacheDir` sendiri.
- **Seeder DEV menulis bertahap** (terukur: murid muncul ±2 detik, sesi lengkap ±6 detik). Tes browser harus menunggu pesan selesai `[seedDummy] Data dummy berhasil dimasukkan ✓` di console, bukan sekadar "muridnya sudah ada" — kalau tidak, tab Sesi dibuka sebelum sesinya dibuat. Jangan pula membuka IndexedDB sebelum Dexie membuatnya: `indexedDB.open("jurnalles")` tanpa versi lebih dulu menciptakan DB kosong versi 1 dan menabrak migrasinya.
- **Tombol di dalam sheet atau modal bisa berada di luar viewport** (mis. catatan perubahan yang panjang), dan `force: true` **tidak** menolong — Playwright gagal dengan "Element is outside of the viewport". Klik lewat DOM: `locator.evaluate((el: HTMLElement) => el.click())`.
- **Uang: buka lewat gerbang PIN di layar Uang**, bukan gembok di blok Uang layar murid — gembok itu disembunyikan selama setelan PIN belum terbaca (`hideUnlock={needsSetup}`), sehingga kadang belum ada saat dibutuhkan. Status buka-kunci hidup di **memori modul**, jadi sesudah terbuka jangan `page.goto` lagi: reload menguncinya kembali. Pakai klik (navigasi sisi klien).
- **Helper tes wajib menutup dengan assertion, bukan `return` diam-diam**, dan jangan menebak baris data yang sedang diuji: ambil snapshot seluruh tabel, diff, lalu ikat baris yang berubah ke sesuatu yang tampil di layar (mis. tanggal di header modal). Dua kebiasaan itu sudah pernah menghasilkan kesimpulan "tidak ada dampak" yang salah dan kegagalan di tempat yang menyesatkan.
- **PowerShell di mesin ini 5.1**: `Set-Content -Encoding utf8NoBOM` tidak ada (enum-nya beda). Tulis UTF-8 tanpa BOM lewat `[System.IO.File]::WriteAllText($p, $c, (New-Object System.Text.UTF8Encoding($false)))`, lalu **verifikasi dengan membaca kembali berkasnya**. Mencetak "berhasil" dari niat sendiri pernah menipu: perintahnya gagal, berkasnya tidak ada, dan laporannya sudah bilang "ditulis".
- **Pelajaran verifikasi lintas proyek** disimpan sebagai skill DSH `browser-bug-verification` (`~/.dsh/skills/browser-bug-verification/`) — berisi daftar kesalahan, kendala sandbox, dan kerangka harness Playwright. Yang **mengikat repo ini tetap §7 di berkas ini**, bukan salinan di luar repo.

---

## 8. Bentuk laporan yang diminta

Satu laporan di akhir tugas, bukan per langkah. Isinya cukup empat hal:

1. Apa yang berubah, dalam bahasa manusia.
2. Perintah apa yang dijalankan dan hasilnya, sekali saja.
3. Apa yang belum selesai atau apa yang ditemukan tapi belum dikerjakan.
4. Kalau ada keputusan yang diambil sendiri, satu baris alasannya.

Tidak perlu mengulang isi dokumen. Tidak perlu menyalin angka yang sudah ada di keluaran perintah.

---

## 9. Berkas prompt dan sisa eksekusi (keputusan pemilik 2026-12-11)

> **Bagian baru di akhir berkas**, bukan sisipan — nomor §1–§8 yang sudah dirujuk dokumen lain tidak bergeser (jebakan §7).

Keputusan pemilik: *"Setiap diminta prompt selalu buat file baru... hapus semua dan terapkan aturan bahwa jika buat prompt maka harus buat di file dan lokasi sama. Semua file bekas AI melakukan eksekusi yang belum dihapus, hapus. Tidak perlu di arsip, bahkan di folder arsip yang bukan file penting coding atau info app, hapuskan."*

| Nomor | Aturan | Akibat yang mengikat |
|---|---|---|
| P1 | **Satu berkas prompt, satu lokasi.** | Semua prompt ditulis di `docs/kerja/PROMPT-SESI-BERIKUTNYA.md`. Isinya **diganti atau ditambah di berkas itu**. Dilarang membuat berkas `PROMPT-*.md` baru di mana pun, termasuk `docs/arsip/`. Kalau sebuah prompt sudah tidak berlaku, isinya diganti, bukan ditinggalkan sebagai berkas kedua. |
| P2 | **Sisa eksekusi dihapus sebelum tugas ditutup.** | Skrip sekali pakai, anchor/row, pesan commit, log tes, profil peramban, `typecheck-output.txt`, dan `test-results/` tidak boleh ditinggal di akar repo atau `docs/`. Alat bantu sementara hanya boleh hidup di `.design-audit/`, dan yang tidak lagi dipakai dihapus. |
| P3 | **Bukti audit punya masa simpan.** | Bukti runtime yang masih dirujuk laporan boleh tinggal di `.design-audit/audit/<tanggal>/` sampai rilis berikutnya. Sesudah temuannya masuk dokumen dan tidak lagi dirujuk, foldernya dihapus. |
| P4 | **Arsip bukan tempat sampah.** | Dokumen arsip yang **bukan** informasi koding/aplikasi — prompt lama, audit tampilan lama, checklist lama, potret arsitektur yang sudah digantikan — **dihapus**, bukan dipindahkan lagi. Syarat: tidak dirujuk dokumen aktif. Kalau masih dirujuk, perbaiki rujukannya pada putaran yang sama. |
| P5 | **Yang tidak boleh dihapus.** | Data ekspor (`leskolui-data-*.csv`, `*.jles`), `.design-audit-suite.json`, dokumen kontrak (`ATURAN-AI.md`, `PEKERJAAN.md`, `SERAH-TERIMA.md`), `RIWAYAT-RILIS.md`, `06-ARSITEKTUR-KODE.md`, panduan `01`–`07`, `TASK-*.md` (kini di `docs/arsip/`), dan bukti audit yang sedang dirujuk laporan. Menghapus salah satunya butuh keputusan pemilik baru. |

**Cara memeriksa sebelum menghapus arsip:** `rg -n "<nama-berkas>" docs README.md` — kalau masih muncul di dokumen aktif, perbaiki rujukannya lebih dulu. `npm run check:docs` wajib hijau sesudah penghapusan, karena tautan yang patah akan menggagalkan gate.
