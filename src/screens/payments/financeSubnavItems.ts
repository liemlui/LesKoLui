export type FinanceSubTab = "ringkasan" | "tagihan" | "pengeluaran" | "rekap";

export const FINANCE_SUBNAV_ITEMS: ReadonlyArray<{
  key: FinanceSubTab;
  label: string;
  ariaLabel: string;
}> = [
  { key: "ringkasan", label: "Analitik", ariaLabel: "Analitik keuangan" },
  { key: "tagihan", label: "Tagihan", ariaLabel: "Rincian tagihan" },
  { key: "pengeluaran", label: "Pengeluaran", ariaLabel: "Pengeluaran" },
  { key: "rekap", label: "Rekap", ariaLabel: "Rekap tahunan" },
];
