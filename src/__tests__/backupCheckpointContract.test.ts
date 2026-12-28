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

  it("semua jalur restore memakai konfirmasi 'Yakin pulihkan' yang mewajibkan ketik PULIHKAN", () => {
    expect(backupSectionSrc).toContain("konfirmasiRestore(");
    expect(backupSectionSrc).toContain("judul: \"Yakin pulihkan data dari backup?\"");
    expect(backupSectionSrc).toContain("kata: RESTORE_CONFIRM_WORD");
    expect(backupSectionSrc).toContain("MENGGANTI seluruh data saat ini");
    expect(backupSectionSrc).toContain("pre-restore");
    // Tiga jalur restore: file, checkpoint Drive terpilih, fallback Drive.
    expect((backupSectionSrc.match(/konfirmasiRestore\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // BackupSection tidak boleh lagi membuka konfirmasi restore tanpa helper tersebut.
    expect(backupSectionSrc).not.toContain("labelLanjut: \"Ya, pulihkan\"");
  });
});
