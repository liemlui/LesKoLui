import { describe, it, expect } from "vitest";
import {
  calcEngagementScore, scoreLabel, scoreBarColor, semesterDateRange, semesterOptions,
  sessionEngagementScore, averageEngagement, engagementAverage, engagementScoreBasis,
  hasObservedSignals, hasScoreRelevantEngagementChanges,
  calcEngagementScoreV2, engagementScoreBasisV2,
  currentEngagementScoreModelVersion, sessionsForEngagementScoreModel,
  hasScoreRelevantEngagementV2Changes,
} from "../lib/engagement";
import type { EngagementLog } from "../db/types";

describe("calcEngagementScore", () => {
  it("starts at 5 (neutral)", () => {
    expect(calcEngagementScore({})).toBe(5);
  });

  it("applies positive modifiers (boosted)", () => {
    expect(calcEngagementScore({ prepared: true })).toBe(7);       // 5+2
    expect(calcEngagementScore({ focused: true })).toBe(6);        // 5+1
    expect(calcEngagementScore({ activeAsking: true })).toBe(6);   // 5+1
    expect(calcEngagementScore({ quickLearner: true })).toBe(6);   // 5+1
  });

  it("applies negative modifiers (mild)", () => {
    expect(calcEngagementScore({ playingPhone: true })).toBe(4);    // 5-1
    expect(calcEngagementScore({ drowsy: true })).toBe(4);          // 5-1
    expect(calcEngagementScore({ needsRepetition: true })).toBe(4); // 5-1
    expect(calcEngagementScore({ hwMissed: true })).toBe(4);        // 5-1
    expect(calcEngagementScore({ restless: true })).toBe(4);        // 5-1 — gelisah loncat-loncat
    expect(calcEngagementScore({ offTask: true })).toBe(4);         // 5-1 — sibuk sendiri
  });

  it("late adalah konteks, bukan sinyal skor engagement", () => {
    expect(calcEngagementScore({ late: true })).toBe(5);
    expect(hasObservedSignals({ late: true })).toBe(false);
    expect(engagementScoreBasis({ late: true })).toBe("none");
    expect(sessionEngagementScore({
      engagement: { late: true, score: 4, scoreBasis: "partial" } as EngagementLog,
    })).toBe(4);
  });

  it("clamps to [1, 10]", () => {
    expect(calcEngagementScore({ prepared: true, focused: true, activeAsking: true, quickLearner: true })).toBe(10);
    expect(calcEngagementScore({ playingPhone: true, drowsy: true, needsRepetition: true, hwMissed: true })).toBe(1);
  });

  it("handles mixed modifiers", () => {
    expect(calcEngagementScore({ prepared: true, playingPhone: true })).toBe(6); // 5+2-1
  });

  // ── New: behavior tags ──
  it("adds positive behavior tags (+1 each, max +3)", () => {
    expect(calcEngagementScore({
      behaviorValences: ["positive"],
    })).toBe(6); // 5+1

    expect(calcEngagementScore({
      behaviorValences: ["positive", "positive", "positive"],
    })).toBe(8); // 5+3

    expect(calcEngagementScore({
      behaviorValences: ["positive", "positive", "positive", "positive", "positive"],
    })).toBe(8); // 5+3, capped
  });

  it("subtracts negative behavior tags (-1 each, max -3)", () => {
    expect(calcEngagementScore({
      behaviorValences: ["negative"],
    })).toBe(4); // 5-1

    expect(calcEngagementScore({
      behaviorValences: ["negative", "negative", "negative"],
    })).toBe(2); // 5-3

    expect(calcEngagementScore({
      behaviorValences: ["negative", "negative", "negative", "negative"],
    })).toBe(2); // 5-3, capped
  });

  it("neutral behavior tags have no effect", () => {
    expect(calcEngagementScore({
      behaviorValences: ["neutral", "neutral"],
    })).toBe(5); // unchanged
  });

  it("handles mixed behavior valences", () => {
    expect(calcEngagementScore({
      behaviorValences: ["positive", "positive", "negative"],
    })).toBe(6); // 5+2-1=6
  });

  // ── New: response quality ──
  it("rewards high-quality academic response", () => {
    expect(calcEngagementScore({ responseTagId: "correct-independent" })).toBe(7);   // 5+2
    expect(calcEngagementScore({ responseTagId: "correct-with-prompt" })).toBe(6);   // 5+1
    expect(calcEngagementScore({ responseTagId: "can-explain-orally" })).toBe(6);    // 5+1
    expect(calcEngagementScore({ responseTagId: "transfer-attempt" })).toBe(6);      // 5+1
    expect(calcEngagementScore({ responseTagId: "metacognitive" })).toBe(6);         // 5+1
  });

  it("penalizes misconception and prerequisite gaps", () => {
    expect(calcEngagementScore({ responseTagId: "misconception" })).toBe(3);         // 5-2
    expect(calcEngagementScore({ responseTagId: "prerequisite-gap" })).toBe(3);      // 5-2
    expect(calcEngagementScore({ responseTagId: "guessing" })).toBe(4);              // 5-1
  });

  it("neutral response tags have no effect", () => {
    expect(calcEngagementScore({ responseTagId: "partial-correct" })).toBe(5);
    expect(calcEngagementScore({ responseTagId: "can-do-procedurally" })).toBe(5);
  });

  // ── Mood: TIDAK lagi memengaruhi skor (audit P2 #15) ──
  it("mood tidak menggeser skor — suasana bukan perilaku", () => {
    // Sebelum P2: "Semangat" +1 dan "Kesulitan" −1. Sesudah: semuanya netral,
    // sehingga satu pengamatan tidak bisa terhitung dua kali (mood + tag).
    expect(calcEngagementScore({ mood: "Semangat" })).toBe(5);
    expect(calcEngagementScore({ mood: "Kesulitan" })).toBe(5);
    expect(calcEngagementScore({ mood: "Biasa" })).toBe(5);
    expect(calcEngagementScore({ prepared: true, mood: "Kesulitan" })).toBe(7);
    expect(calcEngagementScore({ prepared: true, mood: "Semangat" })).toBe(7);
    // Mood + tag perilaku tidak lagi menumpuk:
    expect(calcEngagementScore({ behaviorValences: ["positive"], mood: "Semangat" })).toBe(6);
  });

  // ── Full combo ──
  it("combines all signals correctly", () => {
    // Best case: good indicators + positive behavior + correct response
    expect(calcEngagementScore({
      prepared: true, focused: true,
      behaviorValences: ["positive", "positive"],
      responseTagId: "correct-independent",
      mood: "Semangat",
    })).toBe(10); // 5+3+2+2+2 = 14 → clamp 10

    // Worst case: bad indicators + negative behavior + misconception
    expect(calcEngagementScore({
      drowsy: true, playingPhone: true,
      behaviorValences: ["negative", "negative"],
      responseTagId: "misconception",
      mood: "Kesulitan",
    })).toBe(1); // 5-1-1-2-2 = -1 → clamp 1
  });
});

describe("engagement score model 2", () => {
  it("uses only direct engagement indicators and leaves absent observations unscored", () => {
    expect(calcEngagementScoreV2({})).toBeUndefined();
    expect(calcEngagementScoreV2({
      quickLearner: true,
      needsRepetition: true,
      hwMissed: true,
      bathroomBreaks: true,
      late: true,
      responseTagId: "correct-independent",
      behaviorValences: ["positive"],
    })).toBeUndefined();
    expect(calcEngagementScoreV2({
      prepared: true,
      responseTagId: "misconception",
      behaviorValences: ["negative"],
    })).toBe(7);
  });

  it("normalizes positive and negative signals symmetrically", () => {
    expect(calcEngagementScoreV2({ focused: true })).toBe(7);
    expect(calcEngagementScoreV2({ playingPhone: true })).toBe(4);
    expect(calcEngagementScoreV2({ prepared: true, playingPhone: true })).toBe(5.5);
    expect(calcEngagementScoreV2({ prepared: true, focused: true, activeAsking: true })).toBe(8.2);
    expect(engagementScoreBasisV2({ responseTagId: "correct-independent" })).toBe("none");
    expect(engagementScoreBasisV2({ focused: true, responseTagId: "correct-independent" })).toBe("partial");
  });

  it("selects only the newest score model for aggregates without changing stored scores", () => {
    const legacy = { engagement: { score: 9 } as EngagementLog };
    const current = {
      engagement: { focused: true, score: 7, scoreBasis: "partial", scoreModelVersion: 2 } as EngagementLog,
    };
    expect(currentEngagementScoreModelVersion([legacy, current])).toBe(2);
    expect(sessionsForEngagementScoreModel([legacy, current], 2)).toEqual([current]);
    expect(sessionEngagementScore(legacy)).toBe(9);
    expect(sessionEngagementScore(current)).toBe(7);
    expect(engagementAverage([legacy, current])).toMatchObject({
      average: 7,
      counted: 1,
      total: 1,
    });
  });

  it("does not recalculate a current-model score for changes to academic or legacy-only observations", () => {
    const previous = {
      engagement: {
        prepared: true,
        quickLearner: true,
        score: 7,
        scoreBasis: "partial" as const,
        scoreModelVersion: 2 as const,
      },
      behaviorTags: ["diligent"],
      responseTag: "correct-independent",
    };
    expect(hasScoreRelevantEngagementV2Changes(previous, {
      flags: { prepared: true, quickLearner: false },
    })).toBe(false);
    expect(hasScoreRelevantEngagementV2Changes(previous, {
      flags: { prepared: false },
    })).toBe(true);
  });
});

describe("engagementScoreBasis & hasObservedSignals (audit P2 #11)", () => {
  it("mood/kondisi saja BUKAN pengamatan", () => {
    expect(hasObservedSignals({ mood: "Fokus" })).toBe(false);
    expect(engagementScoreBasis({ mood: "Fokus" })).toBe("none");
  });

  it("indikator inti saja = partial; ditambah observasi lanjutan = full", () => {
    expect(engagementScoreBasis({ focused: true })).toBe("partial");
    expect(engagementScoreBasis({ focused: true, responseTagId: "correct-independent" })).toBe("full");
    expect(engagementScoreBasis({ behaviorValences: ["neutral"] })).toBe("full");
  });

  it("tanpa sinyal apa pun = none", () => {
    expect(engagementScoreBasis({})).toBe("none");
    expect(hasObservedSignals({})).toBe(false);
  });
});

describe("hasScoreRelevantEngagementChanges", () => {
  const previous = {
    engagement: { prepared: true, late: true, score: 6, scoreBasis: "partial" as const },
    behaviorTags: ["enthusiastic"],
    responseTag: "correct-independent",
  };

  it("mengabaikan perubahan field late lama agar snapshot tetap bisa dipertahankan", () => {
    expect(hasScoreRelevantEngagementChanges(previous, {
      flags: { prepared: true, late: false },
      behaviorTags: ["enthusiastic"],
      responseTag: "correct-independent",
    })).toBe(false);
  });

  it("mendeteksi perubahan indikator, tag perilaku, dan respons yang memang membentuk skor", () => {
    expect(hasScoreRelevantEngagementChanges(previous, {
      flags: { prepared: false, late: true },
      behaviorTags: ["enthusiastic"],
      responseTag: "correct-independent",
    })).toBe(true);
    expect(hasScoreRelevantEngagementChanges(previous, {
      flags: { prepared: true, late: true },
      behaviorTags: ["diligent"],
      responseTag: "correct-independent",
    })).toBe(true);
    expect(hasScoreRelevantEngagementChanges(previous, {
      flags: { prepared: true, late: true },
      behaviorTags: ["enthusiastic"],
      responseTag: "guessing",
    })).toBe(true);
  });
});

describe("engagementAverage — cakupan data (audit P3 #17)", () => {
  it("menghitung rata-rata hanya dari sesi berdata dan melaporkan penyebutnya", () => {
    const sessions = [
      { engagement: { score: 6 } as EngagementLog },
      { engagement: { score: 0, scoreBasis: "none" } as EngagementLog }, // tanpa pengamatan
      { engagement: { score: 8 } as EngagementLog },
      {},                                                                // tanpa engagement
    ];
    const result = engagementAverage(sessions);
    expect(result.average).toBe(7);
    expect(result.counted).toBe(2);
    expect(result.total).toBe(4);
    expect(result.noObservation).toBe(1);
  });

  it("sesi dengan basis none tidak pernah menjadi 5/10", () => {
    expect(sessionEngagementScore({ engagement: { score: 0, scoreBasis: "none", mood: "Fokus" } as EngagementLog }))
      .toBeUndefined();
  });
});

describe("scoreLabel", () => {
  it("returns correct labels for score ranges", () => {
    expect(scoreLabel(10).text).toBe("Sangat Baik");
    expect(scoreLabel(9).text).toBe("Sangat Baik");
    expect(scoreLabel(8).text).toBe("Baik");
    expect(scoreLabel(7).text).toBe("Baik");
    expect(scoreLabel(6).text).toBe("Cukup");
    expect(scoreLabel(5).text).toBe("Cukup");
    expect(scoreLabel(4).text).toBe("Kurang Fokus");
    expect(scoreLabel(3).text).toBe("Kurang Fokus");
    expect(scoreLabel(2).text).toBe("Perlu Perhatian");
    expect(scoreLabel(1).text).toBe("Perlu Perhatian");
  });
});

describe("scoreBarColor", () => {
  it("returns correct colors", () => {
    expect(scoreBarColor(10)).toBe("#10B981");
    expect(scoreBarColor(8)).toBe("#10B981");
    expect(scoreBarColor(7)).toBe("#3B82F6");
    expect(scoreBarColor(6)).toBe("#3B82F6");
    expect(scoreBarColor(5)).toBe("#F59E0B");
    expect(scoreBarColor(4)).toBe("#F59E0B");
    expect(scoreBarColor(3)).toBe("#EF4444");
    expect(scoreBarColor(1)).toBe("#EF4444");
  });
});

describe("semesterDateRange", () => {
  it("computes S1 range (Jul-Dec)", () => {
    const r = semesterDateRange("2024/2025-S1");
    expect(r.start).toBe("2024-07-01");
    expect(r.end).toBe("2024-12-31");
  });

  it("computes S2 range (Jan-Jun)", () => {
    const r = semesterDateRange("2024/2025-S2");
    expect(r.start).toBe("2025-01-01");
    expect(r.end).toBe("2025-06-30");
  });
});

describe("semesterOptions", () => {
  it("returns correct number of options", () => {
    expect(semesterOptions(3)).toHaveLength(3);
    expect(semesterOptions(6)).toHaveLength(6);
  });

  it("returns properly formatted values", () => {
    const opts = semesterOptions(2);
    expect(opts.length).toBeGreaterThanOrEqual(2);
    expect(opts[0].value).toMatch(/^\d{4}\/\d{4}-S[12]$/);
    expect(opts[0].label).toMatch(/^Semester [12]/);
  });
});

describe("sessionEngagementScore", () => {
  const eng = (score?: number): { engagement?: EngagementLog } => ({
    engagement: score != null ? { score } as EngagementLog : undefined,
  });

  it("memakai snapshot score bila tersedia", () => {
    expect(sessionEngagementScore(eng(8))).toBe(8);
  });

  it("menghitung ulang dari flag bila snapshot belum ada", () => {
    expect(sessionEngagementScore({ engagement: { prepared: true } as EngagementLog })).toBe(7);
  });

  it("undefined bila tidak ada data engagement", () => {
    expect(sessionEngagementScore({})).toBeUndefined();
  });
});

describe("averageEngagement", () => {
  it("merata-ratakan dan membulatkan skor", () => {
    const sessions = [
      { engagement: { score: 6 } as EngagementLog },
      { engagement: { score: 8 } as EngagementLog },
    ];
    expect(averageEngagement(sessions)).toBe(7);
  });

  it("undefined bila tidak ada skor", () => {
    expect(averageEngagement([{}, {}])).toBeUndefined();
  });
});
