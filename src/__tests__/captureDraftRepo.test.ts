import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/db";
import {
  CaptureDraftConflictError,
  deleteCaptureDraft,
  getCaptureDraft,
  getCaptureDraftByScope,
  getLatestCaptureDraft,
  saveCaptureDraft,
} from "../db/repos/captureDraftRepo";
import type { CaptureDraft } from "../db/types";

function draft(overrides: Partial<CaptureDraft> = {}): Omit<CaptureDraft, "revision" | "updatedAt"> {
  return {
    draftId: "draft-1",
    formatVersion: 1,
    scopeKey: "student:student-1",
    studentId: "student-1",
    phase: "editing",
    form: {
      step: 1,
      date: "2026-09-05",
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
    ...overrides,
  };
}

beforeEach(async () => {
  await db.captureDrafts.clear();
});

describe("capture draft repository", () => {
  it("creates and updates a draft with monotonically increasing revisions", async () => {
    const first = await saveCaptureDraft(draft(), 0);
    const second = await saveCaptureDraft({ ...first, form: { ...first.form, shortNote: "Aljabar" } }, first.revision);

    expect(first.revision).toBe(1);
    expect(second.revision).toBe(2);
    expect((await getCaptureDraft("draft-1"))?.form.shortNote).toBe("Aljabar");
  });

  it("rejects a stale writer instead of overwriting newer text", async () => {
    const first = await saveCaptureDraft(draft(), 0);
    await saveCaptureDraft({ ...first, form: { ...first.form, shortNote: "Versi tab A" } }, first.revision);

    await expect(saveCaptureDraft({ ...first, form: { ...first.form, shortNote: "Versi tab B" } }, first.revision))
      .rejects.toBeInstanceOf(CaptureDraftConflictError);
    expect((await getCaptureDraft("draft-1"))?.form.shortNote).toBe("Versi tab A");
  });

  it("finds a draft by scope and deletes it explicitly", async () => {
    await saveCaptureDraft(draft(), 0);

    expect((await getCaptureDraftByScope("student:student-1"))?.draftId).toBe("draft-1");
    await deleteCaptureDraft("draft-1");
    expect(await getCaptureDraft("draft-1")).toBeUndefined();
  });

  it("rejects a second draftId for a scope that already has a draft", async () => {
    await saveCaptureDraft(draft(), 0);

    await expect(saveCaptureDraft(draft({ draftId: "draft-2" }), 0))
      .rejects.toBeInstanceOf(CaptureDraftConflictError);
    expect(await db.captureDrafts.where("scopeKey").equals("student:student-1").count()).toBe(1);
  });

  it("returns the most recently updated draft across scopes", async () => {
    await db.captureDrafts.bulkAdd([
      { ...draft({ draftId: "draft-lama", scopeKey: "student:a", studentId: "a" }), revision: 1, updatedAt: "2026-01-01T00:00:00.000Z" },
      { ...draft({ draftId: "draft-baru", scopeKey: "student:b", studentId: "b" }), revision: 1, updatedAt: "2026-01-02T00:00:00.000Z" },
    ]);

    expect((await getLatestCaptureDraft())?.draftId).toBe("draft-baru");
  });
});
