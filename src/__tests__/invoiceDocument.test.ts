import { describe, expect, it } from "vitest";
import { namaBerkasRincianLes, nomorInvoice, tanggalTerbitInvoice } from "../lib/invoiceDocument";

describe("nomorInvoice", () => {
  it("deterministik dari bulan dan id, stabil untuk id yang sama", () => {
    const payment = { id: "3fa9c1d2-e5f6-4a7b-8c9d-0e1f2a3b4c5d", month: "2026-06" };
    expect(nomorInvoice(payment)).toBe("INV-202606-3FA9C1");
    expect(nomorInvoice(payment)).toBe(nomorInvoice({ ...payment }));
  });

  it("berbeda untuk id berbeda pada bulan yang sama", () => {
    expect(nomorInvoice({ id: "aaaaaa-1", month: "2026-06" }))
      .not.toBe(nomorInvoice({ id: "bbbbbb-1", month: "2026-06" }));
  });
});

describe("tanggalTerbitInvoice", () => {
  it("membaca createdAt sebagai tanggal WIB (bukan potongan UTC)", () => {
    expect(tanggalTerbitInvoice({ createdAt: "2026-06-30T18:00:00.000Z" })).toBe("2026-07-01");
    expect(tanggalTerbitInvoice({ createdAt: "2026-06-30T10:00:00.000Z" })).toBe("2026-06-30");
  });

  it("undefined untuk data lama tanpa createdAt", () => {
    expect(tanggalTerbitInvoice({})).toBeUndefined();
  });
});

describe("namaBerkasRincianLes", () => {
  it("mempertahankan pola rincian-les dan membersihkan karakter tidak sah", () => {
    expect(namaBerkasRincianLes("Andi Pratama", "2026-06", "pdf")).toBe("rincian-les-Andi-Pratama-2026-06.pdf");
    expect(namaBerkasRincianLes('A/B:C*D?E"F<G>H|I', "2026-06", "jpg"))
      .toBe("rincian-les-A-B-C-D-E-F-G-H-I-2026-06.jpg");
  });

  it("memakai fallback untuk nama kosong", () => {
    expect(namaBerkasRincianLes("   ", "", "pdf")).toBe("rincian-les-Murid-periode.pdf");
  });
});
