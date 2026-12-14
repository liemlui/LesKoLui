import { FINANCE_SUBNAV_ITEMS, type FinanceSubTab } from "./financeSubnavItems";

interface FinanceSubnavProps {
  onOpen: (tab: FinanceSubTab) => void;
  tagihanBadge?: number;
}

/**
 * Pemilih sub-layar Keuangan yang selalu tampil di layar utama `/payments`.
 * Bukan tab ARIA: layar utama bukan salah satu panel tab, jadi tombol biasa
 * dengan navigasi yang jelas lebih aman daripada tab tanpa panel aktif.
 */
export default function FinanceSubnav({ onOpen, tagihanBadge = 0 }: FinanceSubnavProps) {
  return (
    <nav aria-label="Pilih sub-layar Keuangan" className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {FINANCE_SUBNAV_ITEMS.map((item) => {
        const withBadge = item.key === "tagihan" && tagihanBadge > 0;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onOpen(item.key)}
            aria-label={withBadge ? `${item.ariaLabel}, ${tagihanBadge} perlu tindakan` : item.ariaLabel}
            className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-semibold text-[var(--ink-brand)] transition-colors hover:bg-[var(--brand-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-brand)]"
          >
            <span>{item.label}</span>
            {withBadge && (
              <span className="shrink-0 rounded-full bg-[var(--brand-tint-strong)] px-1.5 text-[12px] font-bold text-[var(--ink-brand)]">
                {tagihanBadge > 99 ? "99+" : tagihanBadge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
