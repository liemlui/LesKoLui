import Modal from "../../components/Modal";
import ConfirmSheet from "../../components/ConfirmSheet";
import { monthLabel } from "../../lib/format";
import { formatRupiahDisplay } from "../../lib/moneyDisplay";
import {
  LINK_CONFIRM_MESSAGE,
  type InvoiceDecisionState,
  type LinkTargetState,
} from "./useReportInvoiceIssue";

interface ReportInvoiceDecisionProps {
  decision: InvoiceDecisionState | null;
  linkTarget: LinkTargetState | null;
  busy: boolean;
  /** Status buka-kunci uang dari `useMoneyVisible` pemanggil — nominal selalu lewat gerbang ini. */
  moneyVisible: boolean;
  onCovered: () => void;
  onSeparate: () => void;
  onAskLink: () => void;
  onCancelDecision: () => void;
  onConfirmLink: () => void;
  onCancelLink: () => void;
}

/**
 * Dialog keputusan saat laporan belum bertagihan tetapi sudah ada tagihan
 * manual/lunas untuk murid dan bulan yang sama. Dipakai bersama oleh layar
 * Laporan dan Keuangan → Tagihan supaya pilihannya selalu sama.
 */
export default function ReportInvoiceDecision({
  decision,
  linkTarget,
  busy,
  moneyVisible,
  onCovered,
  onSeparate,
  onAskLink,
  onCancelDecision,
  onConfirmLink,
  onCancelLink,
}: ReportInvoiceDecisionProps) {
  return (
    <>
      {decision && (
        <Modal onClose={onCancelDecision} ariaLabel="Pilih tagihan untuk laporan">
          <h3 className="text-lg font-bold">Sudah ada tagihan lain</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
            Untuk murid dan bulan ini sudah ada tagihan manual/lunas yang belum terhubung ke laporan.
            Aplikasi tidak akan membuat tagihan kedua tanpa pilihan Anda.
          </p>
          <ul className="mt-2 space-y-1 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs">
            {decision.unlinked.map((invoice) => (
              <li key={invoice.id} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {monthLabel(invoice.month)} · {invoice.source === "manual" ? "Manual" : "Otomatis"}
                  {" · "}{invoice.status === "PAID" ? "Lunas" : "Belum dibayar"}
                  {invoice.paidAt ? ` (${invoice.paidAt})` : ""}
                </span>
                <strong>{formatRupiahDisplay(invoice.totalCost, moneyVisible)}</strong>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={onCovered}
              className="w-full rounded-lg border border-[var(--border)] py-2.5 text-sm font-semibold text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface)] disabled:opacity-50"
            >
              Sudah tercakup — jangan buat tagihan baru
            </button>
            {decision.unlinked.length === 1 && (
              <button
                type="button"
                disabled={busy}
                onClick={onAskLink}
                className="w-full rounded-lg border border-[var(--border-brand)] py-2.5 text-sm font-semibold text-[var(--ink-brand)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-50"
              >
                Tautkan tagihan lama ke laporan ini
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onSeparate}
              className="w-full rounded-lg bg-[var(--brand-solid)] py-2.5 text-sm font-semibold text-[var(--on-strong)] transition-colors disabled:opacity-50"
            >
              Buat tagihan terpisah
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onCancelDecision}
              className="w-full py-1 text-center text-xs text-[var(--ink-muted)]"
            >
              Batal
            </button>
          </div>
        </Modal>
      )}

      <ConfirmSheet
        open={linkTarget !== null}
        title="Tautkan tagihan lama ke laporan ini?"
        message={LINK_CONFIRM_MESSAGE}
        confirmLabel="Tautkan"
        busy={busy}
        onCancel={onCancelLink}
        onConfirm={onConfirmLink}
      />
    </>
  );
}
