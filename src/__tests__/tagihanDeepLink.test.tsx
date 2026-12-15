/**
 * T4 — deep-link `studentId` + `reportId` pada tab Tagihan.
 *
 * Menjaga: (1) hanya murid bulanan/default yang disaring; paket dan manual
 * dibiarkan ke jalur lamanya, (2) target reportId menemukan invoice (status
 * apa pun) atau baris laporan siap-ditagih, (3) chip filter dan penanda fokus
 * benar-benar dirender sebagai markup, dan (4) wiring URL → tab → hook ada.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  lolosFilterMurid, saringBarisMurid, targetFokusLaporan, tentukanFokusTagihan,
  type BillRow,
} from "../screens/payments/useInvoiceFilters";
import { ChipFilterMurid, KartuLaporanSiapDitagih } from "../screens/payments/TagihanTab";
import type { MonthlyReport, Payment, Student } from "../db/types";
import paymentsSrc from "../screens/Payments.tsx?raw";
import tagihanTabSrc from "../screens/payments/TagihanTab.tsx?raw";

function murid(over: Partial<Student> & Pick<Student, "id" | "name">): Student {
  return {
    level: "SMA",
    subjects: [],
    parentContact: { phone: "081200000000" },
    hourlyRate: 100000,
    active: true,
    enrolledAt: "2026-01-01",
    ...over,
  };
}

function bayar(over: Partial<Payment> & Pick<Payment, "id" | "studentId">): Payment {
  return {
    month: "2026-09",
    totalCost: 500000,
    status: "UNPAID",
    ...over,
  };
}

function laporan(over: Partial<MonthlyReport> & Pick<MonthlyReport, "id" | "studentId">): MonthlyReport {
  return {
    month: "2026-09",
    periodStart: "2026-09-01",
    periodEnd: "2026-09-30",
    status: "confirmed",
    sessionIds: [],
    templateKey: { themeId: "classic", layoutId: "classic" },
    summaryText: "",
    totalHours: 0,
    totalCost: 500000,
    createdAt: "2026-09-30T00:00:00.000Z",
    ...over,
  };
}

function baris(payment: Payment): BillRow {
  return { payment, report: undefined, student: undefined, sessions: [] };
}

describe("tentukanFokusTagihan", () => {
  const bulanan = murid({ id: "s1", name: "Budi Santoso", billingPolicy: "monthly" });
  const defaultLama = murid({ id: "s2", name: "Ani Lestari" });
  const paket = murid({ id: "s3", name: "Citra Paket", billingPolicy: "session_count" });
  const manual = murid({ id: "s4", name: "Dedi Manual", billingPolicy: "manual" });
  const asing = murid({
    id: "s5",
    name: "Eka Asing",
    billingPolicy: "kuartalan" as Student["billingPolicy"],
  });
  const semua = [bulanan, defaultLama, paket, manual, asing];

  it("bulanan eksplisit + studentId → murid dengan nama benar dan reportId terbawa", () => {
    expect(tentukanFokusTagihan(semua, "s1", "r-42")).toEqual({
      jenis: "murid",
      studentId: "s1",
      studentName: "Budi Santoso",
      reportId: "r-42",
    });
  });

  it("murid lama tanpa billingPolicy diperlakukan bulanan (default)", () => {
    expect(tentukanFokusTagihan(semua, "s2", "")).toEqual({
      jenis: "murid",
      studentId: "s2",
      studentName: "Ani Lestari",
      reportId: "",
    });
  });

  it("session_count → paket tanpa filter murid", () => {
    const fokus = tentukanFokusTagihan(semua, "s3", "r-77");
    expect(fokus).toEqual({ jenis: "paket" });
    expect(fokus).not.toHaveProperty("studentId");
    expect(fokus).not.toHaveProperty("reportId");
  });

  it("manual → manual tanpa filter murid", () => {
    const fokus = tentukanFokusTagihan(semua, "s4", "r-88");
    expect(fokus).toEqual({ jenis: "manual" });
    expect(fokus).not.toHaveProperty("studentId");
    expect(fokus).not.toHaveProperty("reportId");
  });

  it("kosong, murid tidak dikenal, atau kebijakan tak dikenal → tanpa", () => {
    expect(tentukanFokusTagihan(semua, "", "r-1")).toEqual({ jenis: "tanpa" });
    expect(tentukanFokusTagihan(semua, "tidak-ada", "r-1")).toEqual({ jenis: "tanpa" });
    expect(tentukanFokusTagihan(semua, "s5", "r-1")).toEqual({ jenis: "tanpa" });
    expect(tentukanFokusTagihan([], "s1", "r-1")).toEqual({ jenis: "tanpa" });
  });
});

describe("targetFokusLaporan", () => {
  it("invoice UNPAID dengan reportId target → paymentId", () => {
    const rows = [
      baris(bayar({ id: "p-lain", studentId: "s2", reportId: "r-lain" })),
      baris(bayar({ id: "p-target", studentId: "s1", reportId: "r1", status: "UNPAID" })),
    ];
    expect(targetFokusLaporan(rows, "r1", [])).toEqual({
      jenis: "invoice",
      paymentId: "p-target",
    });
  });

  it("invoice PAID tetap ditemukan (status apa pun)", () => {
    const rows = [baris(bayar({
      id: "p-lunas", studentId: "s1", reportId: "r1", status: "PAID", paidAt: "2026-09-10",
    }))];
    expect(targetFokusLaporan(rows, "r1")).toEqual({
      jenis: "invoice",
      paymentId: "p-lunas",
    });
  });

  it("belum ada invoice tetapi laporan siap-ditagih → penanda siap-ditagih reportId", () => {
    const rows = [baris(bayar({ id: "p-lain", studentId: "s2", reportId: "r-lain" }))];
    expect(targetFokusLaporan(rows, "r1", ["r0", "r1"])).toEqual({
      jenis: "siap-ditagih",
      reportId: "r1",
    });
  });

  it("keduanya tidak ada → null", () => {
    const invoiceLain = [baris(bayar({ id: "p-lain", studentId: "s2", reportId: "r-lain" }))];
    expect(targetFokusLaporan(invoiceLain, "r1", ["r0"])).toBeNull();
    expect(targetFokusLaporan([], "r1", [])).toBeNull();
    expect(targetFokusLaporan(invoiceLain, "", ["r1"])).toBeNull();
  });
});

describe("saringan baris per murid", () => {
  const rows = [
    baris(bayar({ id: "p1", studentId: "s1", reportId: "r1" })),
    baris(bayar({ id: "p2", studentId: "s2", reportId: "r2" })),
    baris(bayar({ id: "p3", studentId: "s1", reportId: "r3", status: "PAID" })),
  ];

  it("studentFilterId menyaring baris murid lain", () => {
    expect(saringBarisMurid(rows, "s1").map((row) => row.payment.id)).toEqual(["p1", "p3"]);
    expect(saringBarisMurid(rows, "s2").map((row) => row.payment.id)).toEqual(["p2"]);
  });

  it("studentFilterId undefined → semua lolos", () => {
    expect(saringBarisMurid(rows).map((row) => row.payment.id)).toEqual(["p1", "p2", "p3"]);
    expect(lolosFilterMurid("s1", undefined)).toBe(true);
    expect(lolosFilterMurid(undefined, undefined)).toBe(true);
    expect(lolosFilterMurid("s1", "s2")).toBe(false);
  });
});

describe("markup chip filter murid", () => {
  const html = renderToStaticMarkup(
    <ChipFilterMurid nama="Budi Santoso" onClear={() => {}} />,
  );
  const teks = html.replace(/<!-- -->/g, "");

  it("tombol nyata dengan teks terlihat dan aria-label nama murid", () => {
    expect(html).toMatch(/^<button /);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Hapus filter murid Budi Santoso"');
    expect(teks).toContain("Filter murid: Budi Santoso ×");
  });

  it("nama berbeda ikut tampil di teks dan label hapus", () => {
    const lain = renderToStaticMarkup(
      <ChipFilterMurid nama="Ani & Lestari" onClear={() => {}} />,
    ).replace(/<!-- -->/g, "");
    expect(lain).toContain("Filter murid: Ani &amp; Lestari ×");
    expect(lain).toContain('aria-label="Hapus filter murid Ani &amp; Lestari"');
  });
});

describe("markup kartu laporan siap-ditagih yang disorot", () => {
  const report = laporan({ id: "r1", studentId: "s1" });
  const props = {
    report,
    studentName: "Budi Santoso",
    busy: false,
    onOpenReport: () => {},
    onIssue: () => {},
  };

  it("focused=true → ring + aria-current + data-focused, hanya pada artikel itu", () => {
    const html = renderToStaticMarkup(<KartuLaporanSiapDitagih {...props} focused />);
    expect(html).toMatch(/^<article /);
    expect(html).toContain('aria-current="true"');
    expect(html).toContain('data-focused="true"');
    expect(html).toContain("ring-2 ring-[var(--border-accent)] ring-offset-1");
    expect(html).toContain("Budi Santoso");
    expect(html).toContain("Terbitkan Invoice");
    expect(html).toContain("Lihat Laporan");
    expect(html).toContain("Laporan Final");
  });

  it("focused=false → tanpa penanda/ring fokus, aksi tetap sama", () => {
    const html = renderToStaticMarkup(<KartuLaporanSiapDitagih {...props} focused={false} />);
    expect(html).not.toContain("aria-current");
    expect(html).not.toContain("data-focused");
    expect(html).not.toContain("ring-2");
    expect(html).toContain("Terbitkan Invoice");
  });

  it("busy menonaktifkan tombol terbit", () => {
    const html = renderToStaticMarkup(<KartuLaporanSiapDitagih {...props} focused busy />);
    expect(html).toContain("Menerbitkan...");
    expect(html).toContain("disabled");
  });
});

describe("wiring URL → tab Tagihan", () => {
  it("Payments membaca reportId, meneruskan props, dan menghapus studentId + reportId dengan replace", () => {
    expect(paymentsSrc).toMatch(/const requestedReportId = searchParams\.get\("reportId"\) \?\? "";/);
    expect(paymentsSrc).toContain("requestedReportId={requestedReportId}");
    expect(paymentsSrc).toContain("onClearStudentFilter={handleClearStudentFilter}");
    const start = paymentsSrc.indexOf("const handleClearStudentFilter");
    const end = paymentsSrc.indexOf("};", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = paymentsSrc.slice(start, end);
    expect(body).toContain("new URLSearchParams(searchParams)");
    expect(body).toContain('next.delete("studentId")');
    expect(body).toContain('next.delete("reportId")');
    expect(body).toContain("setSearchParams(next, { replace: true })");
  });

  it("TagihanTab memakai helper fokus, menyaring antrean/no-show, dan meneruskan studentFilterId", () => {
    expect(tagihanTabSrc).toContain("tentukanFokusTagihan(students, requestedStudentId, requestedReportId)");
    expect(tagihanTabSrc).toContain('const studentFilterId = fokus.jenis === "murid" ? fokus.studentId : undefined;');
    expect(tagihanTabSrc).toContain('requestedStudent.billingPolicy === "manual"');
    expect(tagihanTabSrc).toContain("setShowManual(true)");
    const hookStart = tagihanTabSrc.indexOf("const invoice = useInvoiceFilters({");
    const hookEnd = tagihanTabSrc.indexOf("});", hookStart);
    expect(hookStart).toBeGreaterThan(-1);
    expect(tagihanTabSrc.slice(hookStart, hookEnd)).toContain("studentFilterId");
    expect(tagihanTabSrc).toContain("targetFokusLaporan(billRows, requestedReportId, readyReportIds)");
    expect(tagihanTabSrc).toContain("lolosFilterMurid(row.studentId, studentFilterId)");
    expect(tagihanTabSrc).toContain("lolosFilterMurid(student.id, studentFilterId)");
    expect(tagihanTabSrc).toContain("lolosFilterMurid(item.studentId, studentFilterId)");
    expect(tagihanTabSrc).toContain("<ChipFilterMurid nama={fokus.studentName} onClear={onClearStudentFilter} />");
    expect(tagihanTabSrc).toContain("focused={fokusReportIdSiap === report.id}");
    expect(tagihanTabSrc).toContain("expanded={expandedPaymentId === payment.id}");
  });

  it("efek reportId memaksa semua langkah, hanya untuk murid, dan menerapkan sekali per reportId", () => {
    expect(tagihanTabSrc).toContain('if (fokus.jenis !== "murid" || requestedReportId === "") {');
    expect(tagihanTabSrc).toContain("if (appliedReportFocusRef.current === requestedReportId) return;");
    expect(tagihanTabSrc).toContain('setInvoiceStatusFilter("all");');
    expect(tagihanTabSrc).toContain('setInvoiceOriginFilter("semua");');
    expect(tagihanTabSrc).toContain('setAgingFilter("all");');
    expect(tagihanTabSrc).toContain('if (targetFokus?.jenis === "invoice") setExpandedPaymentId(targetFokus.paymentId);');
  });
});
