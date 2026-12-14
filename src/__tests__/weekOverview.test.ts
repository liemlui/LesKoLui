import { describe, expect, it } from "vitest";
import { buildWeekOverview } from "../lib/weekOverview";

describe("buildWeekOverview - cockpit mingguan Beranda", () => {
  it("menghitung terjadwal, selesai, batal, dan tidak hadir", () => {
    const overview = buildWeekOverview([
      { id: "1", status: "SCHEDULED", shortNote: "" },
      { id: "2", status: "DONE", shortNote: "Catatan" },
      { id: "3", status: "CANCELLED", shortNote: "" },
      { id: "4", status: "RESCHEDULED", shortNote: "" },
      { id: "5", status: "NO_SHOW", shortNote: "" },
    ], []);
    expect(overview.counts).toEqual({ scheduled: 1, done: 1, cancelled: 2, noShow: 1 });
    expect(overview.totalSessions).toBe(5);
    expect(overview.doneWithoutNotes).toBe(0);
    expect(overview.pendingFollowUps).toBe(0);
  });

  it("menghitung sesi selesai tanpa catatan singkat maupun narasi", () => {
    const overview = buildWeekOverview([
      { id: "1", status: "DONE", shortNote: "  ", narrative: "" },
      { id: "2", status: "DONE", shortNote: "", narrative: "Narasi ada" },
      { id: "3", status: "DONE", shortNote: "Catatan ada" },
    ], []);
    expect(overview.doneWithoutNotes).toBe(1);
    expect(overview.decision).toContain("1 sesi selesai belum bercatatan");
  });

  it("hanya menghitung tindak lanjut yang belum selesai", () => {
    const overview = buildWeekOverview([], [
      { id: "f1", completedAt: undefined },
      { id: "f2", completedAt: "2026-12-15T00:00:00.000Z" },
      { id: "f3", completedAt: undefined },
    ]);
    expect(overview.pendingFollowUps).toBe(2);
    expect(overview.totalSessions).toBe(0);
    expect(overview.decision).toContain("2 tindak lanjut menggantung");
  });

  it("memberi kalimat tenang saat tidak ada sesi maupun tindak lanjut", () => {
    const overview = buildWeekOverview([], []);
    expect(overview.decision).toBe("Belum ada sesi atau tindak lanjut minggu ini.");
  });

  it("menyatakan minggu beres saat semua selesai dan sudah bercatatan", () => {
    const overview = buildWeekOverview([
      { id: "1", status: "DONE", shortNote: "Selesai" },
      { id: "2", status: "CANCELLED", shortNote: "" },
    ], []);
    expect(overview.decision).toBe("Minggu ini beres: tidak ada pekerjaan yang menggantung.");
  });

  it("kalimat putusan tidak memuat nominal uang", () => {
    const overview = buildWeekOverview([
      { id: "1", status: "DONE", shortNote: "" },
    ], [{ id: "f1" }]);
    expect(overview.decision).not.toMatch(/\bRp\b/);
  });
});
