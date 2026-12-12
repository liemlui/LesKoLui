import { describe, expect, it } from "vitest";
import { plusDaysYmd } from "../lib/dateMath";

/**
 * Penjaga pergeseran tanggal (celah kecil yang ditemukan 2026-12-13).
 * Di WIB, `new Date(ymd + "T00:00:00").toISOString()` memundurkan tanggal satu
 * hari; fungsi ini harus stabil di zona waktu mana pun.
 */
describe("plusDaysYmd", () => {
  it("menambah hari biasa", () => {
    expect(plusDaysYmd("2026-12-13", 30)).toBe("2027-01-12");
  });

  it("melewati batas bulan dan tahun", () => {
    expect(plusDaysYmd("2026-01-31", 1)).toBe("2026-02-01");
    expect(plusDaysYmd("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("mengurangi hari, termasuk tahun kabisat", () => {
    expect(plusDaysYmd("2026-03-01", -1)).toBe("2026-02-28");
    expect(plusDaysYmd("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("mengembalikan masukan apa adanya bila bentuknya bukan YYYY-MM-DD", () => {
    expect(plusDaysYmd("13/12/2026", 1)).toBe("13/12/2026");
  });
});
