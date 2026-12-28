import { describe, expect, it } from "vitest";
import backupSectionSrc from "../screens/settings/BackupSection.tsx?raw";
import settingsSrc from "../screens/Settings.tsx?raw";

describe("kontrak UI checkpoint Google Drive", () => {
  it("BackupSection menampilkan daftar checkpoint dan meneruskan fileId ke mintaPin", () => {
    expect(backupSectionSrc).toContain("listDriveCheckpoints(form.driveBackup)");
    expect(backupSectionSrc).toContain("Checkpoint tersimpan");
    expect(backupSectionSrc).toContain('mintaPin("restoreDrive", undefined, cp.fileId)');
    expect(backupSectionSrc).toContain("Pulihkan checkpoint");
  });

  it("Settings meneruskan fileId pilihan ke handler restore Drive", () => {
    expect(settingsSrc).toContain("restoreDrive: (fileId) => aksiBackup.doDriveRestore(fileId)");
    expect(settingsSrc).toContain("setPinAction({ aksi: \"restoreDrive\", fileId: driveFileId })");
  });
});
