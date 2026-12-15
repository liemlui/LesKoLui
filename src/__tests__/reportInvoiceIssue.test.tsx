import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ReportInvoiceDecision from "../screens/payments/ReportInvoiceDecision";
import {
  INVOICE_ISSUE_MESSAGES,
  initialReportInvoiceState,
  invoiceIssueRequestForDecision,
  linkTargetForDecision,
  reduceReportInvoiceState,
  reportInvoiceIssueErrorMessage,
  reportInvoiceLinkErrorMessage,
  reportInvoiceResultMessage,
  type InvoiceDecisionState,
} from "../screens/payments/useReportInvoiceIssue";
import type { IssueReportInvoiceResult } from "../db/repos";
import type { Payment } from "../db/types";
import tagihanTabSrc from "../screens/payments/TagihanTab.tsx?raw";
import monthlyReportSrc from "../screens/MonthlyReport.tsx?raw";
import hookSrc from "../screens/payments/useReportInvoiceIssue.ts?raw";

/**
 * Pagar regresi T1: penerbitan invoice dari laporan wajib lewat satu pintu
 * (`issueReportInvoice`) di layar Laporan MAUPUN Keuangan → Tagihan.
 */

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: "p1",
    studentId: "s1",
    month: "2026-06",
    totalCost: 250000,
    status: "UNPAID",
    source: "manual",
    ...overrides,
  };
}

const one = makePayment();
const two = [one, makePayment({ id: "p2", status: "PAID", paidAt: "2026-06-10" })];

describe("sumber: satu pintu penerbitan invoice dari laporan", () => {
  it("TagihanTab tidak mengimpor atau memanggil syncReportPayment, dan memakai hook/komponen bersama", () => {
    expect(tagihanTabSrc).not.toMatch(/syncReportPayment/);
    expect(tagihanTabSrc).toMatch(/useReportInvoiceIssue/);
    expect(tagihanTabSrc).toMatch(/ReportInvoiceDecision/);
    expect(tagihanTabSrc).not.toMatch(/Gagal menerbitkan invoice/);
  });

  it("MonthlyReport memakai hook/komponen bersama dan tidak lagi memanggil issueReportInvoice langsung", () => {
    expect(monthlyReportSrc).toMatch(/useReportInvoiceIssue/);
    expect(monthlyReportSrc).toMatch(/<ReportInvoiceDecision/);
    expect(monthlyReportSrc).not.toMatch(/issueReportInvoice\(/);
    expect(monthlyReportSrc).not.toMatch(/linkUnlinkedInvoiceToReport/);
    expect(monthlyReportSrc).not.toMatch(/Sudah ada tagihan lain/);
  });

  it("hook memanggil issueReportInvoice dengan decision dari pilihan", () => {
    expect(hookSrc).toMatch(/issueReportInvoice\(reportId, \{ decision: issueOptions\.decision \}\)/);
  });

  it("aksi tautkan hanya memanggil penautan (payment.id, reportId) dan tidak menerbitkan invoice", () => {
    const start = hookSrc.indexOf("const confirmLink");
    const end = hookSrc.indexOf("const cancelDecision");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const confirmLinkBody = hookSrc.slice(start, end);
    expect(confirmLinkBody).toContain("linkUnlinkedInvoiceToReport(target.payment.id, target.reportId)");
    expect(confirmLinkBody).not.toContain("issueReportInvoice");
  });
});

describe("pemetaan pesan hasil yang identik untuk kedua layar", () => {
  it("created, existing, covered, no-value, dan needs-decision", () => {
    expect(reportInvoiceResultMessage({ status: "created", reportId: "r1", paymentId: "p1" }, "Budi"))
      .toBe("Tagihan berhasil dibuat dari laporan ini ✓ Cek pembayarannya di Keuangan → Penagihan.");
    expect(reportInvoiceResultMessage({ status: "existing", reportId: "r1", paymentId: "p1" }, "Budi"))
      .toBe("Tagihan Budi untuk laporan ini sudah ada ✓ Buka Penagihan untuk memeriksanya.");
    expect(reportInvoiceResultMessage({ status: "covered", reportId: "r1" }, "Budi"))
      .toBe("Tidak ada tagihan baru dibuat. Tagihan lama tidak berubah; laporan tetap tanpa tagihan tertaut sampai Anda menautkannya.");
    expect(reportInvoiceResultMessage({ status: "no-value", reportId: "r1" }, "Budi"))
      .toBe("Laporan ini tidak punya nilai tagihan (total 0), jadi tidak ada tagihan yang dibuat.");
    expect(reportInvoiceResultMessage({ status: "needs-decision", reportId: "r1", unlinked: [one] }, "Budi"))
      .toBe("Ada tagihan manual atau lunas yang belum terhubung. Pilih: sudah tercakup, tautkan, atau buat tagihan terpisah.");
  });

  it("pesan galat kedua aksi", () => {
    expect(reportInvoiceIssueErrorMessage("ledakan")).toBe("Gagal membuat tagihan: ledakan");
    expect(reportInvoiceLinkErrorMessage("ledakan")).toBe("Gagal menautkan tagihan: ledakan");
  });

  it("pesan created/covered/no-value/needs-decision memakai konstanta yang sama", () => {
    expect(INVOICE_ISSUE_MESSAGES.created).toContain("Tagihan berhasil dibuat dari laporan ini");
    expect(INVOICE_ISSUE_MESSAGES.linkSuccess).toContain("Tagihan lama ditautkan ke laporan ini");
  });
});

describe("alur needs-decision melalui helper murni", () => {
  const needsDecision: IssueReportInvoiceResult = {
    status: "needs-decision",
    reportId: "r1",
    unlinked: [one],
  };
  const decided = reduceReportInvoiceState(initialReportInvoiceState, {
    type: "issue-result",
    result: needsDecision,
  });

  it("status needs-decision membuka dialog keputusan dengan unlinked", () => {
    expect(decided.decision).toEqual({ reportId: "r1", unlinked: [one] });
    expect(decided.linkTarget).toBeNull();
  });

  it("covered dan separate mengirim decision yang benar untuk report yang sama", () => {
    expect(invoiceIssueRequestForDecision(decided.decision, "covered"))
      .toEqual({ reportId: "r1", decision: "covered" });
    expect(invoiceIssueRequestForDecision(decided.decision, "separate"))
      .toEqual({ reportId: "r1", decision: "separate" });
    expect(invoiceIssueRequestForDecision(null, "covered")).toBeNull();
  });

  it("hasil non-keputusan menutup dialog keputusan", () => {
    const created = reduceReportInvoiceState(decided, {
      type: "issue-result",
      result: { status: "created", reportId: "r1", paymentId: "p2" },
    });
    expect(created.decision).toBeNull();
    expect(created.linkTarget).toBeNull();
    const covered = reduceReportInvoiceState(decided, {
      type: "issue-result",
      result: { status: "covered", reportId: "r1" },
    });
    expect(covered.decision).toBeNull();
  });

  it("tautkan hanya untuk tepat satu invoice yang belum tertaut", () => {
    expect(linkTargetForDecision(decided.decision)).toEqual({ payment: one, reportId: "r1" });
    const asked = reduceReportInvoiceState(decided, { type: "ask-link" });
    expect(asked.linkTarget).toEqual({ payment: one, reportId: "r1" });

    const twoDecision: InvoiceDecisionState = { reportId: "r1", unlinked: two };
    expect(linkTargetForDecision(twoDecision)).toBeNull();
    const manyState = { decision: twoDecision, linkTarget: null };
    expect(reduceReportInvoiceState(manyState, { type: "ask-link" })).toBe(manyState);
  });

  it("tautan berhasil menutup dialog dan target; batal tautkan mempertahankan keputusan", () => {
    const asked = reduceReportInvoiceState(decided, { type: "ask-link" });
    expect(reduceReportInvoiceState(asked, { type: "link-succeeded" })).toEqual(initialReportInvoiceState);

    const cancelledLink = reduceReportInvoiceState(asked, { type: "cancel-link" });
    expect(cancelledLink.linkTarget).toBeNull();
    expect(cancelledLink.decision).toEqual(decided.decision);

    expect(reduceReportInvoiceState(asked, { type: "cancel-decision" })).toEqual(initialReportInvoiceState);
  });
});

describe("markup dialog keputusan bersama", () => {
  const baseProps = {
    linkTarget: null,
    busy: false,
    moneyVisible: true,
    onCovered: () => {},
    onSeparate: () => {},
    onAskLink: () => {},
    onCancelDecision: () => {},
    onConfirmLink: () => {},
    onCancelLink: () => {},
  };
  const oneDecision: InvoiceDecisionState = { reportId: "r1", unlinked: [one] };

  it("satu tagihan belum tertaut menampilkan tiga pilihan + Batal", () => {
    const html = renderToStaticMarkup(<ReportInvoiceDecision {...baseProps} decision={oneDecision} />);
    expect(html).toContain("Sudah ada tagihan lain");
    expect(html).toContain("Sudah tercakup — jangan buat tagihan baru");
    expect(html).toContain("Tautkan tagihan lama ke laporan ini");
    expect(html).toContain("Buat tagihan terpisah");
    expect(html).toContain("Batal");
    expect(html).toContain("Rp 250.000");
  });

  it("dua tagihan belum tertaut tidak menampilkan tombol tautkan", () => {
    const html = renderToStaticMarkup(
      <ReportInvoiceDecision {...baseProps} decision={{ reportId: "r1", unlinked: two }} />,
    );
    expect(html).toContain("Sudah ada tagihan lain");
    expect(html).toContain("Sudah tercakup — jangan buat tagihan baru");
    expect(html).toContain("Buat tagihan terpisah");
    expect(html).toContain("Batal");
    expect(html).not.toContain("Tautkan tagihan lama ke laporan ini");
  });

  it("nominal di dialog mengikuti gerbang uang (terkunci → tersamar)", () => {
    const locked = renderToStaticMarkup(
      <ReportInvoiceDecision {...baseProps} moneyVisible={false} decision={oneDecision} />,
    );
    expect(locked).toContain("Rp ••••••");
    expect(locked).not.toContain("250.000");

    const open = renderToStaticMarkup(<ReportInvoiceDecision {...baseProps} decision={oneDecision} />);
    expect(open).toContain("Rp 250.000");
  });

  it("tautkan meminta konfirmasi dengan pesan dampak yang sama", () => {
    const html = renderToStaticMarkup(
      <ReportInvoiceDecision {...baseProps} decision={oneDecision} linkTarget={{ payment: one, reportId: "r1" }} />,
    );
    expect(html).toContain("Tautkan tagihan lama ke laporan ini?");
    expect(html).toContain(
      "Dampaknya: hanya kolom reportId yang diisi. Nominal, status, sumber, periode, dan tanggal bayar tagihan lama TIDAK berubah.",
    );
    expect(html).toContain("Tautkan");
  });

  it("tanpa keputusan tidak merender dialog", () => {
    const html = renderToStaticMarkup(<ReportInvoiceDecision {...baseProps} decision={null} />);
    expect(html).not.toContain("Sudah ada tagihan lain");
  });
});
