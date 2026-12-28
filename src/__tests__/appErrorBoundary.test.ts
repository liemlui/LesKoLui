import { describe, expect, it } from "vitest";
import appSrc from "../App.tsx?raw";
import pwaPromptsSrc from "../components/PwaPrompts.tsx?raw";

/**
 * Penjaga batas galat per layar — **keputusan pemilik 2026-12-11** ("Ya setuju").
 *
 * Sebelumnya hanya ada satu `ErrorBoundary` untuk seluruh shell: galat render di
 * satu layar menjatuhkan BottomNav dan seluruh aplikasi ke "Ada yang tidak beres".
 * Repo ini tidak memasang jsdom, jadi penjaganya berbentuk pemeriksaan sumber —
 * pola yang sama dengan `studentSinglePath.test.ts` dan `nativeDialogs.test.ts`.
 *
 * Audit 2026-12-28 (P2): batas global dulu dirender DI DALAM return Layout,
 * sehingga galat render/efek Layout sendiri tidak tertangkap. Sekarang batas
 * global membungkus `<Layout />` di elemen rute akar. Akses penyimpanan mentah
 * di App.tsx/PwaPrompts.tsx juga dijaga lewat helper aman.
 */

describe("App.tsx memasang batas galat per layar", () => {
  it("membungkus <Outlet /> dengan ErrorBoundary berkey pathname", () => {
    const outlet = appSrc.indexOf("<Outlet />");
    expect(outlet).toBeGreaterThan(-1);

    // Cari ErrorBoundary terdekat SEBELUM <Outlet /> yang memakai key pathname.
    const sebelum = appSrc.slice(0, outlet);
    const batas = sebelum.lastIndexOf("<ErrorBoundary");
    expect(batas).toBeGreaterThan(-1);
    const pembuka = sebelum.slice(batas, batas + 120);
    expect(pembuka).toContain("key={location.pathname}");
    expect(pembuka).toContain("fallback=");
    expect(pembuka).toContain("<ScreenErrorFallback />");
  });

  it("memakai location dari useLocation, bukan memanggil hook di dalam JSX", () => {
    expect(appSrc).toContain("const location = useLocation();");
  });

  it("memasang ErrorBoundary global DI ATAS Layout pada elemen rute akar", () => {
    const routerMulai = appSrc.indexOf("createBrowserRouter([");
    expect(routerMulai).toBeGreaterThan(-1);
    const routerBlok = appSrc.slice(routerMulai, appSrc.indexOf("]);", routerMulai));
    // Elemen rute akar wajib membungkus <Layout /> dengan ErrorBoundary;
    // kalau guard ini dihapus, galat di dalam fungsi Layout lolos dari tes.
    expect(routerBlok).toMatch(
      /element:\s*\(\s*<ErrorBoundary>\s*<Layout\s*\/>\s*<\/ErrorBoundary>\s*\)/,
    );
    const semua = [...appSrc.matchAll(/<ErrorBoundary/g)].length;
    expect(semua).toBeGreaterThanOrEqual(2);
  });

  it("Layout tidak menyembunyikan batas global di dalam return-nya sendiri", () => {
    const layoutMulai = appSrc.indexOf("function Layout()");
    const routerMulai = appSrc.indexOf("createBrowserRouter([");
    expect(layoutMulai).toBeGreaterThan(-1);
    expect(routerMulai).toBeGreaterThan(layoutMulai);
    const layoutSrc = appSrc.slice(layoutMulai, routerMulai);
    const returnPertama = layoutSrc.indexOf("return (");
    expect(returnPertama).toBeGreaterThan(-1);
    expect(layoutSrc.slice(returnPertama)).not.toMatch(/return\s*\(\s*<ErrorBoundary/);
  });

  it("fallback layar menyebut data tidak berubah dan jalan kembali ke Beranda", () => {
    const mulai = appSrc.indexOf("function ScreenErrorFallback");
    expect(mulai).toBeGreaterThan(-1);
    const badan = appSrc.slice(mulai, mulai + 900);
    expect(badan).toContain("Data Anda tidak berubah");
    expect(badan).toContain('navigate("/")');
    expect(badan).toContain("Layar lain tetap bisa dibuka");
  });
});

describe("akses penyimpanan di shell aplikasi selalu lewat helper aman", () => {
  it("App.tsx tidak memakai localStorage mentah dan memakai helper safeStorage", () => {
    expect(appSrc).not.toMatch(/\blocalStorage\s*(\.|\[)/);
    expect(appSrc).toContain('from "./lib/safeStorage"');
    expect(appSrc).toMatch(/\breadLocalItem\(/);
    expect(appSrc).toMatch(/\bwriteLocalItem\(/);
  });

  it("PwaPrompts.tsx tidak memakai sessionStorage mentah dan tetap memuat ulang", () => {
    expect(pwaPromptsSrc).not.toMatch(/\bsessionStorage\s*(\.|\[)/);
    const mulai = pwaPromptsSrc.indexOf("const recoverChunk = () => {");
    expect(mulai).toBeGreaterThan(-1);
    const akhir = pwaPromptsSrc.indexOf("};", mulai);
    expect(akhir).toBeGreaterThan(mulai);
    const badan = pwaPromptsSrc.slice(mulai, akhir + 2);
    expect(badan).toContain("readSessionItem(");
    expect(badan).toContain("writeSessionItem(");
    expect(badan).toContain("window.location.reload()");
  });
});
