/**
 * Konstanta wizard "Catat Sesi".
 *
 * Dipisah dari `screens/CaptureSession.tsx` (audit: layar itu sudah 2.677 baris)
 * supaya daftar langkah, pilihan durasi, dan label indikator bisa dibaca — dan
 * diuji — tanpa harus membuka seluruh layar.
 *
 * Catatan penting: daftar `STEPS` di sini **tidak memuat ikon**. Ikon (komponen
 * React) ditempelkan di layar lewat `iconForStep()` agar berkas ini bebas
 * dependensi UI dan bisa diimpor unit test tanpa merender apa pun.
 */
import type { EngagementState } from "./useEngagement";

/** Durasi sesi yang bisa dipilih (jam). */
export const DURATIONS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6] as const;

/** Tinggi bar aksi tetap (kelas `h-[4.25rem]`) — dipublikasikan ke CSS var agar
 *  banner/toast global mengambang di atasnya (audit C-01). Konstanta, bukan hasil
 *  pengukuran: mengukur lewat ref di dalam efek ternyata tidak andal karena efek
 *  bisa berjalan saat ref belum terpasang (render offscreen/transition). */
export const TASK_BAR_H = "4.25rem";

/** Chips cepat "Situasi hari ini" — tap menambah frasa ke kolom bebas situasi.
 *  Murni konteks manusiawi, tidak memengaruhi skor engagement. */
export const SITUASI_CHIPS: ReadonlyArray<{ icon: string; label: string }> = [
  { icon: "😷", label: "Habis sakit" },
  { icon: "😴", label: "Kurang tidur" },
  { icon: "🏃", label: "Habis ekskul" },
  { icon: "🍚", label: "Belum makan" },
  { icon: "📝", label: "Besok ulangan" },
  { icon: "🎉", label: "Ada acara keluarga" },
  { icon: "💭", label: "Ada masalah pribadi" },
  { icon: "⏰", label: "Telat" },
  { icon: "🚪", label: "Pulang lebih awal" },
  { icon: "🏫", label: "Ada kegiatan sekolah" },
  { icon: "👥", label: "Ada acara dengan teman" },
];

/** Definisi tampilan tiap indikator kondisi: ikon, label, dan rona.
 *
 *  Tidak ada angka bobot di sini. Rumus D27 hanya memakai tujuh sinyal
 *  (prepared, focused, activeAsking, playingPhone, drowsy, restless, offTask);
 *  empat indikator lain tetap disimpan sebagai pengamatan tanpa mengubah skor.
 *  Menuliskan delta lama di tombol akan menjanjikan aritmetika yang tidak ada. */
export const ENGAGEMENT_FLAG_META: Record<
  Exclude<keyof EngagementState, "late">,
  { icon: string; label: string; tone: "positive" | "attention" }
> = {
  prepared:        { icon: "📚", label: "Sudah siap",      tone: "positive" },
  focused:         { icon: "🎯", label: "Sangat fokus",    tone: "positive" },
  activeAsking:    { icon: "🙋", label: "Aktif bertanya",  tone: "positive" },
  quickLearner:    { icon: "⚡", label: "Cepat paham",     tone: "positive" },
  playingPhone:    { icon: "📱", label: "Main HP",          tone: "attention" },
  drowsy:          { icon: "🥱", label: "Mengantuk",        tone: "attention" },
  needsRepetition: { icon: "🔄", label: "Perlu diulang",   tone: "attention" },
  hwMissed:        { icon: "❌", label: "PR tidak dibuat",  tone: "attention" },
  bathroomBreaks:  { icon: "🚻", label: "Sering ke toilet", tone: "attention" },
  restless:        { icon: "🦘", label: "Gelisah",          tone: "attention" },
  offTask:         { icon: "🙈", label: "Sibuk sendiri",    tone: "attention" },
};

/** Nama ikon langkah — dipetakan ke komponen di layar (`iconForStep`). */
export type StepIconName = "target" | "book" | "smile" | "clipboard" | "pencil" | "camera";

export interface StepMeta {
  id: number;
  label: string;
  desc: string;
  optional: boolean;
  icon: StepIconName;
}

/** Enam langkah wizard, berurutan. */
export const STEP_META: readonly StepMeta[] = [
  { id: 1, label: "Jadwal",  desc: "Murid & waktu",       optional: false, icon: "target" },
  { id: 2, label: "Materi",  desc: "Mapel & topik",       optional: false, icon: "book" },
  { id: 3, label: "Kondisi", desc: "Kondisi & perilaku",  optional: true,  icon: "smile" },
  { id: 4, label: "Detail",  desc: "Respons & nilai",     optional: true,  icon: "clipboard" },
  { id: 5, label: "Catatan", desc: "Ringkasan sesi",      optional: false, icon: "pencil" },
  { id: 6, label: "Bukti",   desc: "Foto & tanda tangan", optional: true,  icon: "camera" },
] as const;

export type StepNum = 1 | 2 | 3 | 4 | 5 | 6;

/** Rentang langkah yang valid — dipakai saat memulihkan draf. */
export const STEP_MIN: StepNum = 1;
export const STEP_MAX: StepNum = 6;

/** Apakah `n` langkah yang sah? Draf lama bisa memuat angka di luar rentang
 *  (mis. skema berubah), dan memulihkannya tanpa cek membuat wizard kosong. */
export function isValidStep(n: unknown): n is StepNum {
  return typeof n === "number" && Number.isInteger(n) && n >= STEP_MIN && n <= STEP_MAX;
}

/**
 * Langkah tempat sesi boleh **disimpan** (Q2, keputusan pemilik 2026-10-01).
 *
 * Langkah 5 (Catatan) sudah memuat semua yang wajib; Bukti (foto & tanda tangan)
 * ada di langkah 6 dan sifatnya opsional. Karena itu sesi boleh ditutup dari
 * langkah 5, sementara langkah 6 **tetap** menawarkan Bukti bagi yang mau
 * melengkapinya.
 *
 * **Bukan** pengurangan langkah: `STEP_META` tetap 6 langkah, `STEP_MIN`/`STEP_MAX`
 * tidak berubah, dan langkah 6 bukan langkah mati — ia tetap jalan menuju
 * laporan sesi. Yang ditambahkan hanya satu jalan menyimpan lebih awal.
 */
export const SAVE_STEPS: readonly StepNum[] = [5, 6];

/** Apakah langkah `n` boleh menyimpan sesi? Lihat `SAVE_STEPS`. */
export function canSaveFromStep(n: number): boolean {
  return (SAVE_STEPS as readonly number[]).includes(n);
}
