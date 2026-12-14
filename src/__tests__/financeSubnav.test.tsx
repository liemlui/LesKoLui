import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FinanceSubnav from "../screens/payments/FinanceSubnav";
import { FINANCE_SUBNAV_ITEMS } from "../screens/payments/financeSubnavItems";

describe("pemilih sub-layar Keuangan di layar utama", () => {
  it("menyediakan keempat sub-layar dengan label aksesibel", () => {
    const html = renderToStaticMarkup(<FinanceSubnav onOpen={() => undefined} />);
    expect(FINANCE_SUBNAV_ITEMS.map((item) => item.key)).toEqual([
      "ringkasan", "tagihan", "pengeluaran", "rekap",
    ]);
    expect(html).toContain('aria-label="Pilih sub-layar Keuangan"');
    expect(html).toContain('aria-label="Analitik keuangan"');
    expect(html).toContain('aria-label="Rincian tagihan"');
    expect(html).toContain('aria-label="Pengeluaran"');
    expect(html).toContain('aria-label="Rekap tahunan"');
    expect((html.match(/<button/g) ?? []).length).toBe(4);
  });

  it("menampilkan badge tagihan hanya saat ada yang perlu tindakan", () => {
    const kosong = renderToStaticMarkup(<FinanceSubnav onOpen={() => undefined} />);
    expect(kosong).toContain('aria-label="Rincian tagihan"');
    expect(kosong).not.toContain("perlu tindakan");

    const ada = renderToStaticMarkup(<FinanceSubnav onOpen={() => undefined} tagihanBadge={3} />);
    expect(ada).toContain('aria-label="Rincian tagihan, 3 perlu tindakan"');
    expect(ada).toContain(">3</span>");
  });
});
