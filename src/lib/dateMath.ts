/**
 * Aritmetika tanggal kalender tanpa pergeseran zona waktu.
 *
 * **Kenapa ada.** `new Date("2026-12-13T00:00:00")` adalah tengah malam **lokal**;
 * `toISOString()` mengubahnya ke UTC, sehingga di WIB (UTC+7) tanggalnya mundur
 * sehari. Bug itu sempat membuat "sampai = hari ini + 30" menjadi +29 pada
 * pembatalan masal. Semua penambahan hari pada tanggal `YYYY-MM-DD` wajib lewat
 * fungsi ini, bukan lewat `Date` lokal + `toISOString()`.
 */
export function plusDaysYmd(ymd: string, days: number): string {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!cocok) return ymd;
  const [, y, m, d] = cocok;
  const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
