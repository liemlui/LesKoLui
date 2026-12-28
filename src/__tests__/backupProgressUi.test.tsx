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
    expect(html).toContain('aria-valuenow="38"');
    expect(html).toContain("38%");
    expect(html).toContain("Menyiapkan foto &amp; tanda tangan...");
    expect(html).toContain("5.0 MB dari 10.0 MB media");
  });

  it("tahap tak terukur (enkripsi) tidak memalsukan aria-valuenow", () => {
    const html = renderToStaticMarkup(
      <BackupProgressBar progress={{ stage: "encrypt" }} />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).not.toContain("aria-valuenow");
    expect(html).toContain("Mengenkripsi backup...");
    expect(html).toContain("animate-pulse");
  });
});
