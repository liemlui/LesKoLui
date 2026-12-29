import { describe, expect, it } from "vitest";
import backupSectionSrc from "../screens/settings/BackupSection.tsx?raw";

/**
 * Kontrak UI relay backup senyap:
 * - ada tombol jelas "Putuskan relay" yang memanggil handler pemutus,
 * - peringatan bahwa secret relay tersimpan di localStorage perangkat terlihat,
 * - akibat terhadap izin Google dijelaskan (tidak dicabut otomatis).
 */
describe("kontrak UI putuskan relay", () => {
  it("menyediakan tombol Putuskan relay yang memanggil aksi.putuskanRelay", () => {
    expect(backupSectionSrc).toContain("Putuskan relay");
    expect(backupSectionSrc).toContain("aksi.putuskanRelay()");
    expect(backupSectionSrc).toContain("setRelaySecret(\"\")");
    expect(backupSectionSrc).toContain("setDriveAuto(false)");
  });

  it("memperingatkan secret relay tersimpan di localStorage dan grant Google tidak dicabut otomatis", () => {
    expect(backupSectionSrc).toContain("Secret relay disimpan di localStorage perangkat ini");
    expect(backupSectionSrc).toContain("Izin Google tidak dicabut otomatis");
    expect(backupSectionSrc).toContain("myaccount.google.com");
  });
});
