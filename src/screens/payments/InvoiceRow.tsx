import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { MonthlyReport, Payment, Session, Settings, Student } from "../../db/types";
import { reportDisplayStatus } from "../../db/types";
import { formatRupiah, monthLabel, periodLabel, todayWIB } from "../../lib/format";
import { labelDueAt, hasNoDueDateLabel, formatInvoiceDueLabel } from "../../lib/invoiceDueLabel";
import { AGE_BUCKET_LABEL, ageBucket, invoiceAgeDays, invoiceDueAt } from "../../lib/finance";
import { formatNominalSaatKetik, pesanNominal, tampilkanNominal } from "../../lib/amountInput";
import {
  INVOICE_ORIGIN_LABEL, buildManualBillingText,
  invoiceOriginOf, toneForPayment,
} from "../../lib/invoicePresentation";
import { INVOICE_ORIGIN_TONE, paymentStatusPillClass } from "../../lib/toneStyles";
import { buildBillingMessage, toWaNumber } from "../../lib/waBilling";

interface InvoiceRowProps {
  invoice: Payment;
  report?: MonthlyReport;
  student?: Student;
  sessions: Session[];
  settings: Settings;
  expanded: boolean;
  amount: string;
  cancelBusy: boolean;
  onOpen: () => void;
  onAmountChange: (value: string) => void;
  onAmountSave: () => void;
  onTogglePaid: () => void;
  onOpenReport: () => void;
  onOpenInvoice: () => void;
  onCancelPackage: () => void;
  /** Kembalikan nominal tagihan laporan ke hitungan otomatis. */
  onResetAuto?: () => void;
  /** Berapa tagihan yang menunjuk laporan yang sama (0/1 = bukan duplikat). */
  duplicateCount?: number;
  duplicateBusy?: boolean;
  onCorrectDuplicate?: () => void;
  /** TASK-10 L7 — aksi pembatalan/pemulihan/jatuh tempo (PIN-gated di induk). */
  recovery?: {
    /** Tagihan belum lunas yang boleh dibatalkan/dihapus lewat jalur ini. */
    cancelLabel: string | null;
    cancelBusy: boolean;
    onCancel: () => void;
    dueAtSaving: boolean;
    onSaveDueAt: (dueAt: string) => void;
  };
}

const REPORT_DISPLAY_STATUS_LABEL: Record<ReturnType<typeof reportDisplayStatus>, string> = {
  draft: "Draft", final: "Final", shared: "Sudah dibagikan",
};

const REPORT_DISPLAY_STATUS_CLASS: Record<ReturnType<typeof reportDisplayStatus>, string> = {
  draft: "bg-[var(--bg-warn)] text-[var(--ink-warn)]", final: "bg-[var(--bg-success)] text-[var(--ink-success)]", shared: "bg-[var(--accent-tint)] text-[var(--ink-accent)]",
};

export default function InvoiceRow({
  invoice, report, student, sessions, settings, expanded, amount, cancelBusy,
  onOpen, onAmountChange, onAmountSave, onTogglePaid, onOpenReport, onOpenInvoice, onCancelPackage,
  onResetAuto, duplicateCount = 0, duplicateBusy = false, onCorrectDuplicate, recovery,
}: InvoiceRowProps) {
  const paid = invoice.status === "PAID";
  const dueAt = invoiceDueAt(invoice);
  const dueLabel = formatInvoiceDueLabel(dueAt, paid);
  const [dueAtDraft, setDueAtDraft] = useState(dueAt ?? "");
  useEffect(() => { setDueAtDraft(dueAt ?? ""); }, [dueAt]);

  /**
   * G3-02 #9: kolom nominal memakai pemisah ribuan saat mengetik.
   *
   * `amount` dari induk tetap berupa digit mentah (kontrak lama tidak berubah);
   * yang diformat hanya yang ditampilkan. Posisi kursor dihitung ulang sesudah
   * React menulis nilainya, karena kalau tidak kursor melompat ke ujung setiap
   * kali tutor mengetik di tengah angka.
   */
  const amountRef = useRef<HTMLInputElement>(null);
  const kursorRef = useRef<number | null>(null);
  const nilaiNominal = Number(amount.replace(/\D/g, "")) || 0;
  const nilaiNominalTeks = tampilkanNominal(nilaiNominal);
  const [nominalTersimpan, setNominalTersimpan] = useState(false);
  const pesan = pesanNominal(nilaiNominal, { tersimpan: nominalTersimpan });

  useEffect(() => {
    if (kursorRef.current === null || !amountRef.current) return;
    amountRef.current.setSelectionRange(kursorRef.current, kursorRef.current);
    kursorRef.current = null;
  }, [amount]);

  const handleAmountChange = (event: ChangeEvent<HTMLInputElement>) => {
    const hasil = formatNominalSaatKetik(event.target.value, event.target.selectionStart ?? event.target.value.length);
    kursorRef.current = hasil.posisiKursor;
    setNominalTersimpan(false);
    onAmountChange(hasil.teks);
  };

  const handleAmountBlur = () => {
    onAmountSave();
    // Penanda "tersimpan" hanya muncul kalau nilainya memang sah dan berbeda
    // dari nilai yang tersimpan — induk yang memutuskan penulisannya, di sini
    // kita hanya menandai bahwa tutor sudah selesai mengetik.
    if (pesan.jenis === "sah" && nilaiNominal > 0 && nilaiNominal !== invoice.totalCost) {
      setNominalTersimpan(true);
    }
  };

  const periodLbl = invoice.periodStart && invoice.periodEnd ? periodLabel(invoice.periodStart, invoice.periodEnd) : "";
  const totalHours = sessions.reduce((sum, session) => sum + session.durationHours, 0);
  const origin = invoiceOriginOf(invoice, report);
  const standaloneManual = origin === "manual";
  const phone = student?.parentContact?.phone ? toWaNumber(student.parentContact.phone) : "";
  const waText = student
    ? standaloneManual
      ? buildManualBillingText(student, invoice, settings)
      : buildBillingMessage({
          student, sessions, month: invoice.month, settings, amountOverride: invoice.totalCost,
          period: invoice.periodStart && invoice.periodEnd ? { start: invoice.periodStart, end: invoice.periodEnd } : undefined,
          periodLabelText: periodLbl || undefined, tone: toneForPayment(invoice),
        }).text
    : "";
  const metaLine = standaloneManual
    ? "Nominal manual · tanpa sesi"
    : `${sessions.length} pertemuan · ${totalHours} jam · ${periodLbl || "tanpa periode"}`;
  const ageLabel = paid ? null : AGE_BUCKET_LABEL[ageBucket(invoiceAgeDays(invoice, todayWIB()))];

  return (
    <li>
      <button type="button" aria-expanded={expanded} onClick={onOpen}
        className="flex w-full items-center gap-2 py-2.5 text-left transition-colors hover:bg-[var(--surface)]">
        <span aria-hidden="true" className={`shrink-0 text-xs text-[var(--ink-muted)] transition-transform ${expanded ? "rotate-90" : ""}`}>▶</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-semibold text-[var(--ink-strong)]">{student?.name ?? "(dihapus)"}</span>
            <span className={`shrink-0 text-sm font-bold ${paid ? "text-[var(--ink-success)]" : "text-[var(--ink-strong)]"}`}>{formatRupiah(invoice.totalCost)}</span>
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[13px] font-bold ${INVOICE_ORIGIN_TONE[origin]}`}>{INVOICE_ORIGIN_LABEL[origin]}</span>
            <span className="truncate text-xs text-[var(--ink-muted)]">{metaLine}</span>
          </span>
          <span className="mt-0.5 block text-xs font-semibold">
            {paid
              ? <span className="text-[var(--ink-success)]">Lunas{invoice.paidAt ? ` · ${invoice.paidAt}` : ""}</span>
              : (
                <span className="text-[var(--ink-warn)]">
                  Belum dibayar
                  {/* K-03: umur piutang dalam bahasa manusia. Saat jatuh tempo masih di depan
                      dan belum lewat, label lama (bucket ≤ 30 hari) tetap dipakai — itu penanda
                      umur piutang, bukan penanda keterlambatan. */}
                  {dueLabel
                    ? <span className="font-bold"> · {dueLabel}</span>
                    : ageLabel ? ` · ${ageLabel}` : ""}
                  {dueAt ? ` · Jatuh tempo ${labelDueAt(dueAt)}` : ` · ${hasNoDueDateLabel()}`}
                </span>
              )}
          </span>
        </span>
      </button>

      {expanded && <div className="mb-3 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/70 p-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className={paymentStatusPillClass(paid)}>{paid ? "Lunas" : "Belum dibayar"}</span>
          {report && <span className={`inline-flex rounded-full px-1.5 py-0.5 font-bold ${REPORT_DISPLAY_STATUS_CLASS[reportDisplayStatus(report)]}`}>Laporan: {REPORT_DISPLAY_STATUS_LABEL[reportDisplayStatus(report)]}</span>}
          {origin === "package" && <span className="inline-flex rounded-full bg-[var(--accent-tint)] px-1.5 py-0.5 font-bold text-[var(--ink-accent)]">{report?.finalBillingBatch ? "Paket penutup" : `Paket ${report?.billingSessionCount ?? sessions.length} pertemuan`}</span>}
          {duplicateCount > 1 && <span className="inline-flex rounded-full bg-[var(--bg-danger)] px-1.5 py-0.5 font-bold text-[var(--ink-danger)]">Duplikat: {duplicateCount} tagihan</span>}
        </div>
        <div className="rounded-lg bg-[var(--surface-strong)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
          <p>Periode pertemuan: <strong>{periodLbl || "Tanpa sesi"}</strong></p><p>Bulan tagihan: <strong>{monthLabel(invoice.month)}</strong></p><p>Jatuh tempo: <strong>{dueAt ? labelDueAt(dueAt) : hasNoDueDateLabel()}</strong></p>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <label htmlFor={`amount-${invoice.id}`} className="text-xs text-[var(--ink-muted)]">Rp</label>
            <input
              ref={amountRef}
              id={`amount-${invoice.id}`}
              aria-label={`Nominal tagihan ${student?.name ?? "murid"}`}
              aria-describedby={`pesan-nominal-${invoice.id}`}
              className="input flex-1 py-1.5 text-sm"
              inputMode="numeric"
              value={nilaiNominalTeks}
              disabled={paid}
              onChange={handleAmountChange}
              onBlur={handleAmountBlur}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
            />
          </div>
          {/* G3-02 #9: kolom nominal menyebut keadaannya sendiri — pesan bila
              isinya tidak sah, catatan bila nilainya dipotong ke batas, dan tanda
              tersimpan supaya tutor tahu koreksinya sudah tercatat.

              Peran `alert` dipasang hanya saat isinya memang tidak sah. Untuk
              keadaan "tersimpan" elemen ini **tidak** diberi `role="status"`:
              kolom isian sudah menunjuk ke sini lewat `aria-describedby`, dan
              dua live region di satu layar membuat setiap pencarian
              `getByRole("status")` jadi ambigu — itu sudah mematahkan test alur
              tagihan sekali. */}
          <p
            id={`pesan-nominal-${invoice.id}`}
            role={pesan.jenis === "tidak-sah" || pesan.jenis === "dipotong" ? "alert" : undefined}
            className={`mt-1 min-h-[1rem] text-xs ${
              pesan.jenis === "tidak-sah" || pesan.jenis === "dipotong"
                ? "font-semibold text-[var(--ink-danger)]"
                : pesan.jenis === "sah"
                  ? "font-semibold text-[var(--ink-success)]"
                  : "text-[var(--ink-muted)]"
            }`}
          >
            {pesan.pesan}
          </p>
          {!paid && report && invoice.source === "manual" && onResetAuto && (
            <button
              type="button"
              onClick={onResetAuto}
              className="mt-1 min-h-[36px] rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface)]"
            >
              ↺ Kembalikan ke hitungan otomatis
            </button>
          )}
        </div>
        {!paid && recovery && (
          <div className="space-y-1.5 rounded-lg bg-[var(--surface-strong)] px-2.5 py-2">
            <label htmlFor={`due-${invoice.id}`} className="block text-xs font-semibold text-[var(--ink-muted)]">Jatuh tempo</label>
            <div className="flex items-center gap-2">
              <input
                id={`due-${invoice.id}`}
                type="date"
                value={dueAtDraft}
                onChange={(event) => setDueAtDraft(event.target.value)}
                className="input flex-1 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={recovery.dueAtSaving || dueAtDraft.length !== 10 || dueAtDraft === dueAt}
                onClick={() => recovery.onSaveDueAt(dueAtDraft)}
                className="rounded-lg border border-[var(--border-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-accent)] transition-colors hover:bg-[var(--accent-tint)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {recovery.dueAtSaving ? "Menyimpan..." : "Ubah jatuh tempo"}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Hanya untuk tagihan belum dibayar. Mengubah jatuh tempo memengaruhi umur piutang dan nada pesan WA, bukan nominalnya.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {phone && !paid && <a href={`https://wa.me/${phone}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer" className="min-w-[120px] flex-1 rounded-lg bg-[var(--bg-success-strong)] py-2 text-center text-xs font-semibold text-[var(--on-strong)] transition-colors hover:bg-[var(--bg-success-strong)]">Kirim tagihan via WA</a>}
          <button onClick={onTogglePaid} className={`min-w-[120px] flex-1 rounded-lg py-2 text-xs transition-colors ${paid ? "border border-[var(--border)] text-[var(--ink-muted)] font-medium hover:bg-[var(--surface)]" : "bg-[var(--brand-solid)] text-[var(--on-strong)] font-semibold hover:bg-[var(--brand-solid)]"}`}>{paid ? "Tandai belum dibayar" : "Tandai sudah dibayar"}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {student && <button onClick={onOpenReport} className="min-w-[88px] flex-1 rounded-lg border border-[var(--brand-tint-strong)] py-1.5 text-xs font-medium text-[var(--ink-brand)] transition-colors hover:bg-[var(--brand-tint)]">{report ? "Buka laporan" : "Lengkapi laporan"}</button>}
          {student && <button onClick={onOpenInvoice} className="min-w-[88px] flex-1 rounded-lg border border-[var(--border)] py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface)]">Unduh invoice PDF</button>}
          {report?.billingMode === "session_count" && !paid && invoice.source !== "manual" && <button type="button" disabled={cancelBusy} onClick={onCancelPackage} className="min-w-[128px] flex-1 rounded-lg border border-[var(--border-danger)] py-1.5 text-xs font-medium text-[var(--ink-danger)] transition-colors hover:bg-[var(--bg-danger)] disabled:cursor-wait disabled:opacity-50">{cancelBusy ? "Membatalkan..." : report.finalBillingBatch ? "Batalkan tagihan penutup" : "Batalkan tagihan paket"}</button>}
          {recovery?.cancelLabel && (
            <button
              type="button"
              disabled={recovery.cancelBusy}
              onClick={recovery.onCancel}
              className="min-w-[128px] flex-1 rounded-lg border border-[var(--border-danger)] py-1.5 text-xs font-medium text-[var(--ink-danger)] transition-colors hover:bg-[var(--bg-danger)] disabled:cursor-wait disabled:opacity-50"
            >
              {recovery.cancelBusy ? "Memproses..." : recovery.cancelLabel}
            </button>
          )}
          {duplicateCount > 1 && invoice.source !== "manual" && (report || invoice.status !== "PAID") && onCorrectDuplicate && (
            <button
              type="button"
              disabled={duplicateBusy}
              onClick={onCorrectDuplicate}
              className="min-w-[128px] flex-1 rounded-lg border border-[var(--border-danger)] bg-[var(--bg-danger)] py-1.5 text-xs font-semibold text-[var(--ink-danger)] transition-colors hover:bg-[var(--bg-danger)] disabled:cursor-wait disabled:opacity-50"
            >
              {duplicateBusy ? "Mengoreksi..." : "Koreksi duplikat"}
            </button>
          )}
        </div>
      </div>}
    </li>
  );
}
