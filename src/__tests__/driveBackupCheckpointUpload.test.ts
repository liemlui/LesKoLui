import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadBackupCheckpoint } from "../lib/driveBackup";

function cp(fileId: string, backupAt: string) {
  return { fileId, backupAt };
}

describe("uploadBackupCheckpoint (rotasi 3 checkpoint Drive)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => (k === "leskolui_relay_secret" ? "rahasia" : null),
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    vi.stubGlobal("location", { origin: "https://aplikasi.test" });
    fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.endsWith("/api/drive/token")) {
        return new Response(JSON.stringify({ access_token: "token-uji", expires_in: 3600 }), {
          status: 200, headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("uploadType=multipart") && method === "POST") {
        return new Response(JSON.stringify({ id: "file-baru" }), {
          status: 200, headers: { "content-type": "application/json" },
        });
      }
      if (method === "DELETE") return new Response(null, { status: 204 });
      return new Response("tidak ditemukan", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("membuat checkpoint baru, menghapus yang tertua, dan menyimpan 3 terbaru", async () => {
    const existing = {
      fileId: "cp-3",
      backupAt: "2026-01-03T00:00:00.000Z",
      checkpoints: [
        cp("cp-3", "2026-01-03T00:00:00.000Z"),
        cp("cp-2", "2026-01-02T00:00:00.000Z"),
        cp("cp-1", "2026-01-01T00:00:00.000Z"),
      ],
    };
    const hasil = await uploadBackupCheckpoint(new Blob(["isi-backup"]), existing);

    expect(hasil.driveBackup.fileId).toBe("file-baru");
    expect(hasil.driveBackup.backupAt > "2026-01-03T00:00:00.000Z").toBe(true);
    expect(hasil.driveBackup.checkpoints?.map((c) => c.fileId)).toEqual(["file-baru", "cp-3", "cp-2"]);
    expect(hasil.removed.map((c) => c.fileId)).toEqual(["cp-1"]);
    expect(hasil.cleanupFailed).toEqual([]);
    expect(hasil.driveBackup.checkpoints?.[0].sizeBytes).toBe("isi-backup".length);
    expect(hasil.driveBackup.checkpoints?.[0].fileName).toMatch(/^leskolui-backup-.*\.jles$/);

    const hapus = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "DELETE");
    expect(hapus).toHaveLength(1);
    expect(String(hapus[0][0])).toContain("/files/cp-1");
  });

  it("melaporkan kemajuan unggah lewat XHR saat tersedia", async () => {
    const progres: number[] = [];
    const dibuat: Array<{ onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void }> = [];
    class FakeXHR {
      upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
      status = 0;
      responseText = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open() { /* tidak perlu */ }
      setRequestHeader() { /* tidak perlu */ }
      send() {
        dibuat.push(this.upload);
        setTimeout(() => {
          this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
          this.status = 200;
          this.responseText = JSON.stringify({ id: "file-xhr" });
          this.onload?.();
        }, 0);
      }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXHR as unknown as typeof XMLHttpRequest);

    const hasil = await uploadBackupCheckpoint(
      new Blob(["isi"]),
      undefined,
      (fraction) => progres.push(fraction),
    );
    expect(hasil.driveBackup.fileId).toBe("file-xhr");
    expect(dibuat).toHaveLength(1);
    expect(progres).toEqual([0.5]);
  });

  it("bila hapus checkpoint lama gagal, backup baru tetap tersimpan dan checkpoint lama dilacak untuk dicoba lagi", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.endsWith("/api/drive/token")) {
        return new Response(JSON.stringify({ access_token: "token-uji", expires_in: 3600 }), {
          status: 200, headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("uploadType=multipart") && method === "POST") {
        return new Response(JSON.stringify({ id: "file-baru-2" }), {
          status: 200, headers: { "content-type": "application/json" },
        });
      }
      if (method === "DELETE") return new Response("gagal", { status: 500 });
      return new Response("tidak ditemukan", { status: 404 });
    });
    const existing = {
      fileId: "cp-3",
      backupAt: "2026-01-03T00:00:00.000Z",
      checkpoints: [
        cp("cp-3", "2026-01-03T00:00:00.000Z"),
        cp("cp-2", "2026-01-02T00:00:00.000Z"),
        cp("cp-1", "2026-01-01T00:00:00.000Z"),
      ],
    };
    const hasil = await uploadBackupCheckpoint(new Blob(["isi"]), existing);

    expect(hasil.driveBackup.fileId).toBe("file-baru-2");
    expect(hasil.removed).toEqual([]);
    expect(hasil.cleanupFailed.map((c) => c.fileId)).toEqual(["cp-1"]);
    expect(hasil.driveBackup.checkpoints?.map((c) => c.fileId)).toEqual(["file-baru-2", "cp-3", "cp-2", "cp-1"]);
  });
});
