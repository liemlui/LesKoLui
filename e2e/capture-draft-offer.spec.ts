import { test, expect } from "./fixtures";
import { siapkanData, tutupPengganggu } from "./integrityHelpers";

/**
 * Audit 2027-01-02, E-01: draf Catat Sesi disimpan per murid. Membuka
 * `/capture` lewat tombol nav bawah (scope `new`) tidak menawarkan draf itu
 * sampai murid yang sama dipilih kembali. Keputusan pemilik: tawarkan draf
 * terbaru berlabel murid; tautan harus membuka scope aslinya.
 */
test("tombol nav Catat sesi menawarkan draf terbaru berlabel murid", async ({ page }) => {
  await siapkanData(page);

  const murid = await page.evaluate(() => new Promise<{ id: string; name: string } | null>((resolve) => {
    const req = indexedDB.open("jurnalles");
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("students", "readonly");
      const all = tx.objectStore("students").getAll();
      all.onsuccess = () => {
        const rows = all.result as Array<{ id: string; name: string; active?: boolean }>;
        const row = rows.find((r) => r.active !== false);
        db.close();
        resolve(row ? { id: row.id, name: row.name } : null);
      };
      all.onerror = () => { db.close(); resolve(null); };
    };
  }));
  expect(murid, "tidak ada murid contoh").not.toBeNull();
  const student = murid!;

  await page.evaluate(async ({ id }) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("jurnalles");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("captureDrafts", "readwrite");
        tx.objectStore("captureDrafts").put({
          draftId: "e2e-draft-offer",
          formatVersion: 1,
          revision: 1,
          updatedAt: new Date().toISOString(),
          scopeKey: `student:${id}`,
          studentId: id,
          phase: "editing",
          form: {
            step: 1,
            date: "2027-01-02",
            durationHours: 1,
            subjects: [],
            topic: "",
            topicSearch: "",
            shortNote: "",
            needsWork: "",
            predictedGrade: "",
            engagementFlags: {},
            behaviorTags: [],
            situasiNote: "",
          },
        });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  }, { id: student.id });

  await page.goto("/capture");
  await tutupPengganggu(page);
  const tawaran = page.getByText(`Ada draf Catat Sesi untuk ${student.name}`);
  await expect(tawaran).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Buka draf" }).click();
  await expect(page).toHaveURL(new RegExp(`/capture\\?studentId=${encodeURIComponent(student.id)}`));
  await expect(page.getByText("Draf Catat Sesi tersedia")).toBeVisible({ timeout: 10_000 });
});
