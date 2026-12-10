import { describe, expect, it } from "vitest";
import appSrc from "../App.tsx?raw";
import paymentsSrc from "../screens/Payments.tsx?raw";
import studentDetailSrc from "../screens/StudentDetail.tsx?raw";
import monthlyReportSrc from "../screens/MonthlyReport.tsx?raw";
import hookSrc from "../hooks/useMoneyVisible.ts?raw";
import maskedMoneySrc from "../components/ui/MaskedMoney.tsx?raw";
import pinGateSrc from "../screens/uang/PinGateForm.tsx?raw";

/**
 * A3 (audit 2026-12-10) — bukti rute uang tidak bisa dilewati.
 *
 * Yang dijaga, dan baris yang menjadi buktinya:
 * 1. `/payments` adalah rute uang penuh: `const money = useMoneyVisible();` lalu
 *    `if (!money.visible) { return <PinGateForm … /> }` **sebelum** keempat tab
 *    keuangan dirender. Rute langsung (`/payments`, `/payments?tab=…`) karena itu
 *    tetap mendarat di gerbang, bukan di angka.
 * 2. Status buka-kunci hidup di memori modul:
 *    `let state: MoneyState = { unlocked: false, error: "" };` — tidak ada
 *    `localStorage`/`sessionStorage`/`indexedDB` yang menyimpannya, sehingga
 *    muat ulang (modul dievaluasi lagi) selalu kembali terkunci. Kontrak B2
 *    (sekali buka berlaku selama aplikasi terbuka) tidak berubah.
 * 3. Tombol kembali tidak membuka apa pun: tidak ada parameter URL yang
 *    membaca status buka-kunci; status hanya berubah lewat `unlock(pin)`.
 * 4. Layar uang lain (`/students/:id`, `/report`) memakai `useMoneyVisible`
 *    dan/atau `MaskedMoney`, jadi angka tetap tersamar walau rutenya dibuka
 *    langsung.
 *
 * Ini penjaga **sumber**, bukan tes DOM. Repo ini tidak memasang jsdom; klik dan
 * muat ulang sungguhan tetap wilayah Playwright/perangkat (batas kejujuran).
 */

const MONEY_ROUTE_TABS = ["<RingkasanTab", "<TagihanTab", "<PengeluaranTab", "<RekapTab"];

function occurrenceAfter(source: string, needle: string, from: number): number {
  return source.indexOf(needle, from);
}

describe("A3 — rute uang tidak bisa dilewati", () => {
  it("rute /payments memakai useMoneyVisible dan berhenti di PinGateForm sebelum tab keuangan", () => {
    expect(appSrc).toContain('{ path: "/payments", element: <Payments /> }');
    expect(paymentsSrc).toContain("const money = useMoneyVisible();");

    const gate = paymentsSrc.indexOf("if (!money.visible) {");
    expect(gate, "gerbang money.visible hilang dari Payments.tsx").toBeGreaterThan(-1);
    expect(paymentsSrc).toContain("<PinGateForm");
    expect(paymentsSrc).toContain("onUnlock={money.unlock}");
    expect(pinGateSrc).toMatch(/type="password"|inputMode="numeric"/);

    for (const tab of MONEY_ROUTE_TABS) {
      const rendered = occurrenceAfter(paymentsSrc, tab, gate);
      expect(rendered, `${tab} dirender sebelum gerbang`).toBeGreaterThan(gate);
    }
  });

  it("status buka-kunci hidup di memori modul dan tidak pernah ditulis ke storage", () => {
    // Baris yang dijaga — inisialisasi modul, bukan state komponen.
    expect(hookSrc).toContain('let state: MoneyState = { unlocked: false, error: "" };');
    expect(hookSrc).toContain("useSyncExternalStore(subscribe, getSnapshot, getSnapshot)");
    // Tidak ada API penyimpanan yang dipanggil (komentar yang menyebut
    // "localStorage" sengaja tidak dihitung karena bukan pemanggilan).
    expect(hookSrc).not.toMatch(/\b(?:localStorage|sessionStorage)\s*\./);
    expect(hookSrc).not.toMatch(/\bindexedDB\s*\./);
    // Satu-satunya tempat status menjadi terbuka adalah sesudah verifyPin berhasil.
    const verified = hookSrc.indexOf("await verifyPin(pin, storedPin)");
    const opened = hookSrc.indexOf("unlocked: true");
    expect(verified).toBeGreaterThan(-1);
    expect(opened).toBeGreaterThan(verified);
    expect(hookSrc.match(/unlocked:\s*true/g)).toHaveLength(1);

    // Layar uang tidak menyimpan status buka-kunci di storage.
    for (const [name, source] of Object.entries({
      "Payments.tsx": paymentsSrc,
      "StudentDetail.tsx": studentDetailSrc,
      "MonthlyReport.tsx": monthlyReportSrc,
    })) {
      expect(source, `${name} memanggil storage`).not.toMatch(/\b(?:localStorage|sessionStorage)\s*\./);
    }

    // Tidak ada jalan pintas lewat URL (mis. ?unlock=1) yang dibaca layar uang.
    expect(paymentsSrc).not.toMatch(/searchParams\.get\(\s*["'](?:unlock|unlocked|money|pin)["']\s*\)/i);
  });

  it("rute murid dan laporan tetap menyamarkan angka lewat useMoneyVisible/MaskedMoney", () => {
    expect(studentDetailSrc).toContain("useMoneyVisible()");
    expect(studentDetailSrc).toContain("moneyVisible={money.visible}");
    expect(maskedMoneySrc).toContain("const money = useMoneyVisible();");

    expect(monthlyReportSrc).toContain("useMoneyVisible()");
    expect(monthlyReportSrc).toContain("moneyVisible={money.visible}");
    expect(monthlyReportSrc).toContain("formatRupiahDisplay");
  });
});
