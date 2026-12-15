# SUMBER KATALOG CAMBRIDGE LOWER SECONDARY SCIENCE 0893 — 2026-12-15

> **Status:** catatan sumber untuk kelengkapan learning objective Stage 7 (instruksi pemilik 2026-12-15). **Cakupan:** Stage 7 saja, sesuai permintaan. Stage 8 dan 9 belum dipasang.

## 1. Sumber

- Halaman resmi: [Cambridge Lower Secondary Science (0893)](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-lower-secondary/curriculum/science/) — mengonfirmasi enam strand dan bahwa kurikulum memuat learning objective per stage.
- Dokumen: *Cambridge Lower Secondary Science 0893 Curriculum Framework*, diterbitkan September 2020 untuk pengajaran pertama September 2021, versi 2.0, berkas `tcm143-595685` (tautan resmi yang Anda akses lewat halaman di atas; PDF resmi tidak dapat diunduh langsung dalam sesi ini).
- Teks learning objective dibaca dari salinan publik sekolah yang mengutip kerangka resmi dengan kode yang sama: [BIS Subject Handbook 2025–26](https://www.biscopenhagen.com/_files/ugd/843ce4_fc5ff061b20a445a974e8d251ade616c.pdf) (bagian Science, Stage 7). Kode dan beberapa butir dicocokkan dengan kutipan kerangka resmi yang terindeks publik.

## 2. Kelengkapan Stage 7: 72 learning objective

| Strand | Sub-strand resmi | Jumlah |
|---|---|---:|
| Biology | Structure and function (7Bs.01–05) · Life processes (7Bp.01–04) · Ecosystems (7Be.01–02) | 11 |
| Chemistry | Materials and their structure (7Cm.01–07) · Properties of materials (7Cp.01–07) · Changes to materials (7Cc.01–04) | 18 |
| Physics | Forces and energy (7Pf.01–04) · Light and sound (7Ps.01–02) · Electricity and magnetism (7Pe.01–05) | 11 |
| Earth and Space | Planet Earth (7ESp.01–03) · Cycles on Earth (7ESc.01) · Earth in space (7ESs.01–04) | 8 |
| Thinking and Working Scientifically | Models and representations (7TWSm.01–02) · Scientific enquiry: purpose and planning (7TWSp.01–05) · Carrying out scientific enquiry (7TWSc.01–07) · Scientific enquiry: analysis, evaluation and conclusions (7TWSa.01–05) | 19 |
| Science in Context | 7SIC.01–05 | 5 |
| **Total** | | **72** |

## 3. Yang dipasang

- Enam unit strand di `src/lib/ibTopics.ts` sekarang memuat **seluruh 72** learning objective Stage 7 sebagai topik, masing-masing ditulis `kode + teks resmi`. Topik placeholder tingkat strand yang lama diganti oleh daftar lengkap.
- Kode `7TWSa.05` (Present and interpret observations and measurements appropriately): salinan handbook menulis `7TSWa.05`; kode resmi yang konsisten dengan Stage 8/9 adalah `7TWSa.05` dan itu yang dipakai.
- Penjaga: `src/__tests__/topicCoverage.test.ts` menegaskan 72 topik, jumlah per strand (19/11/18/11/8/5), setiap topik berkode, dan 72 kode unik. Pencarian "living things" tetap berfungsi lewat alias strand Biologi.
- Batas: Stage 8/9 tidak ditambahkan; katalog tetap pada tingkat learning objective (bukan seluruh skema kerja per unit pelajaran).

## 4. Batas kejujuran

PDF resmi tidak dapat diunduh langsung dari sesi ini; teks berasal dari salinan publik yang mengutip kerangka resmi. Bila kelak PDF resmi tersedia langsung, pencocokan ulang tinggal membandingkan 72 butir di atas dengan dokumen tersebut.
