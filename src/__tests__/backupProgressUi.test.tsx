import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BackupProgressBar from "../components/BackupProgressBar";

describe("BackupProgressBar", () => {
  it("menampilkan bilah kemajuan dengan persen & byte media saat terukur", () => {
    const html = renderToStaticMarkup(
      <BackupProgressBar
        progress={{
          stage: "encode-media",
          fraction: 0.5,
          processedBytes: 5 * 1024 * 1024,
          totalBytes: 10 * 1024 * 1024,
        }}
      />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="35"');
    expect(html).toContain("35%");
    expect(html).toContain("Menyiapkan foto &amp; tanda tangan...");
    expect(html).toContain("5.0 MB dari 10.0 MB media");
    expect(html).toContain("Sudah berjalan");
  });

  it("tahap enkripsi tetap menampilkan persentase perkiraan, waktu berjalan, dan penanda perkiraan", () => {
    const html = renderToStaticMarkup(
      <BackupProgressBar progress={{ stage: "encrypt" }} />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="65"');
    expect(html).toContain("±65%");
    expect(html).toContain("Mengenkripsi backup...");
    expect(html).toContain("Perkiraan");
    expect(html).toContain("Sudah berjalan");
  });

  it("unggah Drive menampilkan byte terunggah saat persennya terukur", () => {
    const html = renderToStaticMarkup(
      <BackupProgressBar
        progress={{
          stage: "upload",
          fraction: 0.5,
          processedBytes: 4 * 1024 * 1024,
          totalBytes: 8 * 1024 * 1024,
        }}
      />,
    );
    expect(html).toContain('aria-valuenow="93"');
    expect(html).toContain("93%");
    expect(html).toContain("4.0 MB dari 8.0 MB terunggah");
  });
});
