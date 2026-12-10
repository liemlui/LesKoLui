import { describe, expect, it } from "vitest";
import appSrc from "../App.tsx?raw";

/**
 * Penjaga batas galat per layar — **keputusan pemilik 2026-12-11** ("Ya setuju").
 *
 * Sebelumnya hanya ada satu `ErrorBoundary` untuk seluruh shell: galat render di
 * satu layar menjatuhkan BottomNav dan seluruh aplikasi ke "Ada yang tidak beres".
 * Repo ini tidak memasang jsdom, jadi penjaganya berbentuk pemeriksaan sumber —
 * pola yang sama dengan `studentSinglePath.test.ts` dan `nativeDialogs.test.ts`.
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
  });

  it("memakai location dari useLocation, bukan memanggil hook di dalam JSX", () => {
    expect(appSrc).toContain("const location = useLocation();");
  });

  it("tetap mempertahankan batas galat global sebagai jaring terakhir", () => {
    const semua = [...appSrc.matchAll(/<ErrorBoundary/g)].length;
    expect(semua).toBeGreaterThanOrEqual(2);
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
