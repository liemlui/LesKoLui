# SUMBER KATALOG IB — 2026-12-15

> **Status:** catatan sumber untuk D5 (dikerjakan atas instruksi pemilik 2026-12-15; menggantikan status “belum terverifikasi” pada K12/K21 untuk tingkat kerangka resmi publik). **Lingkup verifikasi:** daftar mapel, struktur kelompok, dan nama unit/tema pada kerangka resmi yang tersedia publik (halaman kurikulum IB dan Subject Brief). **Bukan** verifikasi terhadap panduan lengkap berbayar (Programme Resource Centre/IB Store); setiap sub-topik di luar yang tercantum di bawah belum diklaim lengkap.

## 1. Sumber resmi yang diperiksa

| Bagian | Sumber resmi | Yang diverifikasi |
|---|---|---|
| IB MYP | [MYP curriculum](https://www.ibo.org/programmes/middle-years-programme/curriculum/) | delapan kelompok mapel: Language and literature, Language acquisition, Individuals and societies, Sciences, Mathematics, Arts, Physical and health education, Design |
| IB DP | [DP curriculum](https://www.ibo.org/programmes/diploma-programme/curriculum/) | kelompok 1–6 dan tiga unsur inti (TOK, EE, CAS) |
| Biologi DP | [halaman Biologi](https://www.ibo.org/programmes/diploma-programme/curriculum/sciences/biology/) dan [Subject Brief Biologi, first assessment 2025](https://www.ibo.org/globalassets/new-structure/recognition/pdfs/dp_sciences_biology_subject-brief_jan_2022_e.pdf) | empat tema (Unity and diversity; Form and function; Interaction and interdependence; Continuity and change), Experimental programme, dan nama topiknya |
| Kimia DP | [halaman Kimia](https://www.ibo.org/programmes/diploma-programme/curriculum/sciences/chemistry/) dan [Subject Brief Kimia, first assessment 2025](https://www.ibo.org/globalassets/new-structure/recognition/pdfs/dp_sciences_chemistry_subject-brief_jan_2022_e.pdf) | enam komponen (Structure 1–3, Reactivity 1–3) dan 22 subtopik |
| Fisika DP | [halaman Fisika](https://www.ibo.org/programmes/diploma-programme/curriculum/sciences/physics/) dan [Subject Brief Fisika, first assessment 2025](https://www.ibo.org/globalassets/new-structure/recognition/pdfs/dp_sciences_physics_subject-brief_jan_2022_f.pdf) | lima tema A–E dan 24 topik |
| Bahasa B DP | Subject Brief Language B (first assessment 2020), bagian *Content outline* | lima tema resmi dan recommended topics |
| TOK | [TOK course at a glance](https://xmltwo.ibo.org/publications/DP/Group0/d_0_tokxx_tsm_2003_1/en/tok_glance_en.pdf) dan [TOK syllabus](https://xmltwo.ibo.org/publications/EAD/2023_EN/TOK/ToK_EN.pdf) | core theme, lima optional themes, lima areas of knowledge |

Catatan akses: PDF di `ibo.org` memblokir pengambilan langsung dari sesi ini (Cloudflare). Isi Subject Brief Biologi dan Language B dibaca dari salinan publik sekolah yang mengutip brief resmi ([Biologi](https://ds-izmir.com/wp-content/uploads/2025/01/Yasemin_Bio_Subject-brief-HL_engl_v2-neu.pdf), [Language B/Ab initio](https://rmsc.sa.edu.au/wp-content/uploads/Curriculum-Guide-IB-DIPLOMA-12032024.pdf)); daftar komponen Kimia dan Fisika dicocokkan dengan halaman resmi dan laporan penyelarasan resmi IB ([Kimia Meksiko](https://ibo.org/globalassets/new-structure/research/pdfs/final-ib-dp-country-alignment-studies-mexico-report-eng.pdf), [Kimia Jepang](https://www.ibo.org/globalassets/new-structure/research/pdfs/japan-dp-curriculum-alignment-study-final-report-eng.pdf)). Sumber utama tetap dokumen resmi IB yang ditautkan.

## 2. Yang ditambahkan ke katalog (`src/lib/ibTopics.ts`)

| Mapel | Unit baru | Jumlah topik |
|---|---|---:|
| Biology (DP) | 2025 — Unity and diversity · Form and function · Interaction and interdependence · Continuity and change · Experimental programme | 43 |
| Chemistry (DP) | 2025 — Structure 1–3 · Reactivity 1–3 | 22 |
| Physics (DP) | 2025 — A: Space, time and motion · B: The particulate nature of matter · C: Wave behaviour · D: Fields · E: Nuclear and quantum physics | 24 |
| English B, French B, Spanish B, Mandarin B, Bahasa Indonesia B | 2020 — lima tema Language B untuk masing-masing mapel | 29 per mapel |
| Theory of Knowledge | 2022 — Core theme · Optional themes · Areas of knowledge | 11 |

Unit lama (Biologi 1–10, Kimia 1–11, Fisika 1–8, dan entri lama lain) **tetap dipertahankan** untuk kohort yang masih memakai silabus sebelumnya. Tidak ada unit yang dihapus. Unit Bahasa B dan TOK ditambahkan sebagai pelengkap, bukan pengganti.

## 3. Batas yang tetap berlaku

- MYP tidak menetapkan daftar topik/unit yang wajib; katalog MYP di aplikasi adalah kerangka pengajaran (konsep, konteks, dan topik buku) yang **bukan** daftar resmi IB. Yang diverifikasi untuk MYP adalah delapan kelompok mapelnya.
- Panduan lengkap DP (sub-topik, learning objective, perbedaan SL/HL per butir) tidak dapat diakses tanpa akun sekolah; verifikasi ini berhenti di tingkat kerangka/unit yang dipublikasikan.
- Tidak ada perubahan data siswa, skema, atau perilaku pencatatan. Hanya isi katalog topik yang bertambah.
- Penjaga: `src/__tests__/ibCatalogD5.test.ts` (6 tes) memeriksa unit dan jumlah topik yang ditambahkan serta delapan kelompok mapel MYP.
