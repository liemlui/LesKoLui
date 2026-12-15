/**
 * T3 — baris laporan draf di Beranda Uang.
 *
 * Membuktikan tiga hal: (1) baris draf menampilkan chip "Draf" dan tombol
 * "Finalkan" (bukan "Terkirim"/"Lihat"), (2) target buka draf adalah layar
 * Laporan dengan reportId ter-encode — invoice/laporan lain tetap tab Tagihan,
 * dan (3) baris invoice terkirim/lewat/lunas mempertahankan label & aksinya.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import UangBeranda, { BarisTagihanRingkas } from "../screens/uang/UangBeranda";
import {
  bukaBaris,
  labelAksiUtama,
  tujuanBukaBaris,
  urlLaporan,
} from "../screens/uang/uangBerandaAksi";
import type { BarisTagihan } from "../lib/financeRows";
import { buildFinanceOverview } from "../lib/financeOverview";

type BarisWajib = Pick<BarisTagihan, "key" | "keadaan" | "tindakan">;

function buatBaris(over: Partial<BarisTagihan> & BarisWajib): BarisTagihan {
  return {
    studentId: "s1",
    studentName: "Ani",
    amount: 1_200_000,
    asal: "laporan",
    mode: "Mode baris",
    cakupan: "September 2026",
    refs: {},
    aksi: [],
    ...over,
  };
}

const DRAF = buatBaris({
  key: "report:r-draf",
  keadaan: "draf",
  tindakan: "finalkan",
  asal: "laporan",
  mode: "Draf laporan September 2026",
  refs: { reportId: "r-draf" },
  aksi: ["finalkan"],
});

const FINAL = buatBaris({
  key: "report:r-final",
  keadaan: "siap-ditagih",
  tindakan: "terbitkan",
  asal: "laporan",
  mode: "Laporan September 2026",
  refs: { reportId: "r-final" },
  aksi: ["terbitkan", "kirim-wa", "rincian"],
});

const TERKIRIM = buatBaris({
  key: "payment:p-terkirim",
  keadaan: "terkirim",
  tindakan: "tagih",
  asal: "terbit",
  mode: "Tagihan terbit",
  dueAt: "2026-10-20",
  refs: { paymentId: "p-terkirim" },
  aksi: ["kirim-wa", "tandai-lunas", "ubah-jumlah", "batalkan", "rincian"],
});

const LEWAT = buatBaris({
  key: "payment:p-lewat",
  keadaan: "lewat",
  tindakan: "tagih",
  asal: "terbit",
  mode: "Tagihan terbit",
  dueAt: "2026-09-01",
  umurHari: 36,
  refs: { paymentId: "p-lewat" },
  aksi: ["kirim-wa", "tandai-lunas", "ubah-jumlah", "batalkan", "rincian"],
});

const LUNAS = buatBaris({
  key: "payment:p-lunas",
  keadaan: "lunas",
  tindakan: "riwayat",
  asal: "terbit",
  mode: "Tagihan terbit",
  dueAt: "2026-09-01",
  refs: { paymentId: "p-lunas" },
  aksi: ["rincian"],
});

function renderBeranda(rows: BarisTagihan[]): string {
  const overview = buildFinanceOverview({ month: "2026-09", rows, cash: [], reports: [] });
  return renderToStaticMarkup(
    <UangBeranda
      month="2026-09"
      rows={rows}
      overview={overview}
      onBukaSub={() => {}}
      onBukaLaporan={() => {}}
    />,
  );
}

function renderBaris(baris: BarisTagihan): string {
  return renderToStaticMarkup(
    <ul>
      <BarisTagihanRingkas baris={baris} onBukaSub={() => {}} onBukaLaporan={() => {}} />
    </ul>,
  );
}

describe("tujuanBukaBaris — target aksi per baris", () => {
  it("draf membuka Laporan dengan reportId ter-encode", () => {
    expect(tujuanBukaBaris(DRAF)).toEqual({
      jenis: "laporan",
      reportId: "r-draf",
      url: "/report?reportId=r-draf",
    });
  });

  it("reportId dengan karakter khusus di-encode tepat sekali", () => {
    const khusus = { ...DRAF, refs: { reportId: "r/2026 09&x" } };
    expect(tujuanBukaBaris(khusus)).toEqual({
      jenis: "laporan",
      reportId: "r/2026 09&x",
      url: "/report?reportId=r%2F2026%2009%26x",
    });
    expect(urlLaporan("r/2026 09&x")).toBe("/report?reportId=r%2F2026%2009%26x");
  });

  it("invoice terkirim/lewat/lunas dan laporan final tetap membuka tab Tagihan", () => {
    for (const baris of [TERKIRIM, LEWAT, LUNAS, FINAL]) {
      expect(tujuanBukaBaris(baris)).toEqual({ jenis: "tagihan" });
    }
  });

  it("draf tanpa reportId jatuh aman ke tab Tagihan", () => {
    expect(tujuanBukaBaris({ ...DRAF, refs: {} })).toEqual({ jenis: "tagihan" });
  });

  it("bukaBaris memanggil handler yang tepat", () => {
    const onBukaSub = vi.fn();
    const onBukaLaporan = vi.fn();

    bukaBaris(DRAF, { onBukaSub, onBukaLaporan });
    expect(onBukaLaporan).toHaveBeenCalledWith("r-draf");
    expect(onBukaSub).not.toHaveBeenCalled();

    onBukaSub.mockClear();
    onBukaLaporan.mockClear();
    bukaBaris(TERKIRIM, { onBukaSub, onBukaLaporan });
    expect(onBukaSub).toHaveBeenCalledWith("tagihan");
    expect(onBukaLaporan).not.toHaveBeenCalled();

    onBukaSub.mockClear();
    onBukaLaporan.mockClear();
    bukaBaris({ ...DRAF, refs: {} }, { onBukaSub, onBukaLaporan });
    expect(onBukaSub).toHaveBeenCalledWith("tagihan");
    expect(onBukaLaporan).not.toHaveBeenCalled();
  });
});

describe("labelAksiUtama — label tombol per baris", () => {
  it("mengikuti baris.aksi: finalkan → Finalkan, terbitkan → Terbitkan, kirim-wa → Tagih, sisanya Lihat", () => {
    expect(labelAksiUtama(DRAF)).toBe("Finalkan");
    expect(labelAksiUtama(FINAL)).toBe("Terbitkan");
    expect(labelAksiUtama(TERKIRIM)).toBe("Tagih");
    expect(labelAksiUtama(LEWAT)).toBe("Tagih");
    expect(labelAksiUtama(LUNAS)).toBe("Lihat");
  });
});

describe("BarisTagihanRingkas — chip dan tombol per keadaan", () => {
  it("draf: chip Draf berwarna accent (bukan bahaya), tombol Finalkan, tanpa Terkirim", () => {
    const html = renderBaris(DRAF);
    expect(html).toContain('bg-[var(--accent-tint)] text-[var(--ink-accent)]">Draf</span>');
    expect(html).not.toContain("Terkirim");
    expect(html).not.toContain("bg-[var(--bg-danger)]");
    expect(html).toMatch(/<button[^>]*>Finalkan<\/button>/);
    expect(html).not.toMatch(/<button[^>]*>Lihat<\/button>/);
    expect(html).toContain("Draf laporan September 2026");
  });

  it("invoice terkirim: chip Terkirim, tombol Tagih", () => {
    const html = renderBaris(TERKIRIM);
    expect(html).toContain(">Terkirim</span>");
    expect(html).toMatch(/<button[^>]*>Tagih<\/button>/);
    expect(html).not.toContain(">Draf</span>");
    expect(html).not.toContain("Finalkan");
  });

  it("invoice lewat: chip Terlambat + umur, tombol Tagih", () => {
    const html = renderBaris(LEWAT);
    expect(html).toContain(">Terlambat</span>");
    expect(html).toContain("Terlambat 36 hari");
    expect(html).toMatch(/<button[^>]*>Tagih<\/button>/);
    expect(html).not.toContain(">Draf</span>");
  });

  it("invoice lunas: chip Lunas, tombol Lihat", () => {
    const html = renderBaris(LUNAS);
    expect(html).toContain(">Lunas</span>");
    expect(html).toMatch(/<button[^>]*>Lihat<\/button>/);
    expect(html).not.toContain(">Draf</span>");
  });

  it("laporan final siap-ditagih: chip Siap ditagih, tombol Terbitkan", () => {
    const html = renderBaris(FINAL);
    expect(html).toContain(">Siap ditagih</span>");
    expect(html).toMatch(/<button[^>]*>Terbitkan<\/button>/);
    expect(html).not.toContain(">Draf</span>");
  });
});

describe("UangBeranda — baris draf terlihat dan tidak dihitung sebagai tagih/terbitkan", () => {
  it("draf saja: chip Draf, tombol Finalkan, ringkasan '1 laporan perlu disahkan'", () => {
    const html = renderBeranda([DRAF]);
    expect(html).toContain("1 pekerjaan menunggu");
    expect(html).toContain("1 laporan perlu disahkan");
    expect(html).not.toContain("siap diterbitkan");
    expect(html).not.toContain("belum dibayar");
    expect(html).toContain('bg-[var(--accent-tint)] text-[var(--ink-accent)]">Draf</span>');
    expect(html).not.toContain("Terkirim");
    expect(html).toMatch(/<button[^>]*>Finalkan<\/button>/);
    expect(html).not.toMatch(/<button[^>]*>Lihat<\/button>/);
  });

  it("campuran: draf dan invoice terkirim membawa chip/tombol masing-masing, lunas tetap riwayat", () => {
    const html = renderBeranda([TERKIRIM, DRAF, FINAL, LEWAT, LUNAS]);
    expect(html).toContain("4 pekerjaan menunggu");
    expect(html).toContain("1 siap diterbitkan");
    expect(html).toContain("1 laporan perlu disahkan");
    expect(html).toContain("2 belum dibayar");
    expect(html).toMatch(/>Draf<\/span>/);
    expect(html).toMatch(/>Terkirim<\/span>/);
    expect(html).toMatch(/<button[^>]*>Finalkan<\/button>/);
    expect(html).toMatch(/<button[^>]*>Tagih<\/button>/);
    expect(html).not.toMatch(/<button[^>]*>Lihat<\/button>/);
    // Invoice lunas adalah riwayat, bukan pekerjaan: tidak dirender di Beranda Uang.
    expect(html).not.toContain("p-lunas");
  });
});
