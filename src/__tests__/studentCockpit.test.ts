import { describe, expect, it } from "vitest";
import { buildStudentCockpit } from "../lib/studentCockpit";
import {
  currentEngagementScoreModelVersion, engagementAverage,
  sessionEngagementScore, sessionsForEngagementScoreModel,
} from "../lib/engagement";
import type { Session } from "../db/types";
import panelSrc from "../screens/studentDetail/StudentCockpitPanel.tsx?raw";

function session(overrides: Partial<Session> & Pick<Session, "id" | "date">): Session {
  return {
    studentId: "s1",
    durationHours: 1,
    subjects: ["Math"],
    shortNote: "",
    status: "DONE",
    rateSnapshot: 100_000,
    cost: 100_000,
    createdAt: `${overrides.date}T00:00:00.000Z`,
    updatedAt: `${overrides.date}T00:00:00.000Z`,
    ...overrides,
  };
}

function v2Session(
  id: string,
  date: string,
  score: number | null | undefined,
  responseTag?: string,
  signals: { prepared?: boolean; drowsy?: boolean } = {},
): Session {
  return session({
    id,
    date,
    responseTag,
    engagement: {
      prepared: signals.prepared,
      drowsy: signals.drowsy,
      scoreBasis: score == null ? "none" : "partial",
      score: score ?? 0,
      scoreModelVersion: 2,
    },
  });
}

describe("buildStudentCockpit - cockpit Ringkas murid", () => {
  const sessions = [
    session({
      id: "lama-1", date: "2026-09-01",
      engagement: { prepared: true, score: 8, scoreBasis: "partial" },
    }),
    session({
      id: "lama-2", date: "2026-09-08",
      engagement: { drowsy: true, score: 3, scoreBasis: "partial" },
    }),
  ];
  const projects = [
    { type: "IA" as const, milestones: [
      { id: "m1", title: "Proposal", status: "done" as const },
      { id: "m2", title: "Analisis", status: "pending" as const },
    ] },
    { type: "EE" as const, milestones: [] },
  ];

  it("tidak mencampur skor model lama dan model baru", () => {
    const mixed = [
      ...sessions,
      v2Session("baru-1", "2026-10-01", 7.5, "correct-independent", { prepared: true }),
      v2Session("baru-2", "2026-10-08", 6, "misconception", { drowsy: true }),
    ];
    const cockpit = buildStudentCockpit({ sessions: mixed, projects });
    expect(currentEngagementScoreModelVersion(mixed)).toBe(2);
    expect(cockpit.engagement.modelVersion).toBe(2);
    expect(cockpit.engagement.lastScore).toBe(6);
    expect(cockpit.engagement.counted).toBe(2);
    expect(cockpit.engagement.total).toBe(2);
    expect(cockpit.engagement.recentScores.map((p) => p.sessionId)).toEqual(["baru-1", "baru-2"]);

    // Angka yang sama dengan helper yang dipakai laporan untuk sesi model baru.
    const modelSessions = sessionsForEngagementScoreModel(mixed, 2);
    const coverage = engagementAverage(modelSessions);
    expect(cockpit.engagement.counted).toBe(coverage.counted);
    expect(cockpit.engagement.total).toBe(coverage.total);
    expect(cockpit.engagement.lastScore)
      .toBe(sessionEngagementScore(modelSessions[modelSessions.length - 1]));
  });

  it("sesi tanpa indikator tidak dihitung dan penyebut menyebutnya", () => {
    const data = [
      v2Session("a", "2026-10-01", null, "partial-correct", {}),
      v2Session("b", "2026-10-02", 7, "can-explain-orally", { prepared: true }),
      v2Session("c", "2026-10-03", 9, "correct-independent", { prepared: true }),
    ];
    const cockpit = buildStudentCockpit({ sessions: data, projects: [] });
    expect(cockpit.engagement.counted).toBe(2);
    expect(cockpit.engagement.total).toBe(3);
    expect(cockpit.engagement.noObservation).toBe(1);
    expect(cockpit.engagement.denominatorLabel).toContain("2 dari 3");
    expect(cockpit.engagement.denominatorLabel).toContain("1 tanpa pengamatan");
  });

  it("memilih paling banyak enam sesi berdata secara kronologis", () => {
    const many = Array.from({ length: 8 }, (_, index) =>
      v2Session(`s${index + 1}`, `2026-10-${String(index + 1).padStart(2, "0")}`, 3 + index, undefined, { prepared: true }),
    );
    const cockpit = buildStudentCockpit({ sessions: many, projects: [] });
    expect(cockpit.engagement.recentScores).toHaveLength(6);
    expect(cockpit.engagement.recentScores[0].score).toBe(5);
    expect(cockpit.engagement.recentScores[5].score).toBe(10);
    expect(cockpit.engagement.lastScore).toBe(10);
  });

  it("menampilkan label pemahaman apa adanya dan distribusinya", () => {
    const data = [
      v2Session("a", "2026-10-01", 6, "correct-independent", { prepared: true }),
      v2Session("b", "2026-10-02", 7, "correct-independent", { prepared: true }),
      v2Session("c", "2026-10-03", 4, "misconception", { drowsy: true }),
    ];
    const cockpit = buildStudentCockpit({ sessions: data, projects: [] });
    expect(cockpit.understanding.latestLabel).toBe("Miskonsepsi");
    expect(cockpit.understanding.answered).toBe(3);
    expect(cockpit.understanding.distribution).toEqual([
      { label: "Benar mandiri", count: 2 },
      { label: "Miskonsepsi", count: 1 },
    ]);
  });

  it("menyusun tren nilai dari perbandingan prediksi dan nilai akhir", () => {
    const data = [
      session({ id: "g1", date: "2026-09-01", predictedGrade: "5", actualGrade: "6" }),
      session({ id: "g2", date: "2026-10-01", predictedGrade: "6", actualGrade: "5" }),
      session({ id: "g3", date: "2026-11-01", predictedGrade: "7" }),
    ];
    const cockpit = buildStudentCockpit({ sessions: data, projects: [] });
    expect(cockpit.gradeTrend.totalRows).toBe(3);
    expect(cockpit.gradeTrend.compared).toBe(2);
    expect(cockpit.gradeTrend.up).toBe(1);
    expect(cockpit.gradeTrend.down).toBe(1);
    expect(cockpit.gradeTrend.direction).toBe("turun");
    expect(cockpit.gradeTrend.latest).toMatchObject({ predicted: "7", actual: "" });
  });

  it("menurunkan status IA/EE dari milestone proyek, bukan kolom status baru", () => {
    const cockpit = buildStudentCockpit({ sessions: [], projects });
    expect(cockpit.projects.ia).toMatchObject({
      exists: true, done: 1, total: 2, percent: 50, state: "jalan",
    });
    expect(cockpit.projects.ee).toMatchObject({
      exists: true, done: 0, total: 0, state: "kosong",
    });
    const tanpa = buildStudentCockpit({ sessions: [], projects: [] });
    expect(tanpa.projects.ia.exists).toBe(false);
    expect(tanpa.projects.ia.label).toBe("Belum ada proyek IA");
  });

  it("panel cockpit tidak memuat nominal atau pemanggil format uang", () => {
    expect(panelSrc).not.toMatch(/formatRupiah\(/);
    expect(panelSrc).not.toMatch(/MaskedMoney/);
    expect(panelSrc).not.toMatch(/\bRp\b/);
  });
});
