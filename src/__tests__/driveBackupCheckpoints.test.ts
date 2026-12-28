import { describe, expect, it } from "vitest";
import {
  MAX_DRIVE_CHECKPOINTS,
  driveBackupInfoFromCheckpoints,
  listDriveCheckpoints,
  normalizeDriveCheckpoints,
  rotateDriveCheckpoints,
} from "../lib/driveBackupCheckpoints";
import type { DriveBackupCheckpoint } from "../db/types";

function cp(fileId: string, backupAt: string, sizeBytes?: number): DriveBackupCheckpoint {
  return { fileId, backupAt, ...(sizeBytes !== undefined ? { sizeBytes } : {}) };
}

describe("checkpoint backup Google Drive (maks 3 bergilir)", () => {
  it("membaca data lama { fileId, backupAt } sebagai satu checkpoint", () => {
    const list = listDriveCheckpoints({ fileId: "legacy", backupAt: "2026-10-01T00:00:00.000Z" });
    expect(list).toEqual([{ fileId: "legacy", backupAt: "2026-10-01T00:00:00.000Z" }]);
    expect(MAX_DRIVE_CHECKPOINTS).toBe(3);
  });

  it("mengurutkan terbaru lebih dulu, membuang duplikat, dan membatasi tampilan 3", () => {
    const driveBackup = {
      fileId: "cp-2",
      backupAt: "2026-10-02T00:00:00.000Z",
      checkpoints: [
        cp("cp-1", "2026-10-01T00:00:00.000Z"),
        cp("cp-3", "2026-10-03T00:00:00.000Z", 1234),
        cp("cp-2", "2026-10-02T00:00:00.000Z"),
        cp("cp-4", "2026-10-04T00:00:00.000Z"),
        cp("cp-3", "2026-10-03T00:00:00.000Z", 1234),
      ],
    };
    const list = listDriveCheckpoints(driveBackup);
    expect(list.map((x) => x.fileId)).toEqual(["cp-4", "cp-3", "cp-2"]);
    expect(normalizeDriveCheckpoints(driveBackup).map((x) => x.fileId)).toEqual(["cp-4", "cp-3", "cp-2", "cp-1"]);
  });

  it("rotasi menambah checkpoint baru dan menandai yang tertua untuk dihapus", () => {
    const existing = {
      fileId: "cp-3",
      backupAt: "2026-10-03T00:00:00.000Z",
      checkpoints: [
        cp("cp-3", "2026-10-03T00:00:00.000Z"),
        cp("cp-2", "2026-10-02T00:00:00.000Z"),
        cp("cp-1", "2026-10-01T00:00:00.000Z"),
      ],
    };
    const baru = cp("cp-4", "2026-10-04T00:00:00.000Z", 5000);
    const { next, removed } = rotateDriveCheckpoints(existing, baru);

    expect(next.map((x) => x.fileId)).toEqual(["cp-4", "cp-3", "cp-2"]);
    expect(removed.map((x) => x.fileId)).toEqual(["cp-1"]);

    const info = driveBackupInfoFromCheckpoints(next);
    expect(info).toMatchObject({
      fileId: "cp-4",
      backupAt: "2026-10-04T00:00:00.000Z",
      checkpoints: next,
    });
  });

  it("checkpoint lama berformat tunggal ikut bergilir dan dihapus setelah tergeser", () => {
    const legacy = { fileId: "legacy", backupAt: "2026-10-01T00:00:00.000Z" };
    let current: Parameters<typeof rotateDriveCheckpoints>[0] = legacy;
    const dihapus: string[] = [];
    for (const [fileId, backupAt] of [
      ["cp-2", "2026-10-02T00:00:00.000Z"],
      ["cp-3", "2026-10-03T00:00:00.000Z"],
      ["cp-4", "2026-10-04T00:00:00.000Z"],
    ] as const) {
      const r = rotateDriveCheckpoints(current, cp(fileId, backupAt));
      dihapus.push(...r.removed.map((x) => x.fileId));
      current = driveBackupInfoFromCheckpoints(r.next);
    }
    expect(dihapus).toEqual(["legacy"]);
    expect(current?.checkpoints?.map((x) => x.fileId)).toEqual(["cp-4", "cp-3", "cp-2"]);
  });

  it("mengabaikan entri rusak dan mengembalikan undefined untuk daftar kosong", () => {
    const driveBackup = {
      fileId: "",
      backupAt: "bukan-tanggal",
      checkpoints: [
        { fileId: "", backupAt: "2026-10-01T00:00:00.000Z" },
        { fileId: "x", backupAt: "bukan-tanggal" },
        null,
        cp("ok", "2026-10-02T00:00:00.000Z"),
      ],
    };
    expect(normalizeDriveCheckpoints(driveBackup as never).map((x) => x.fileId)).toEqual(["ok"]);
    expect(driveBackupInfoFromCheckpoints([])).toBeUndefined();
  });
});
