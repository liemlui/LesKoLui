/**
 * Cockpit Ringkas murid — keterlibatan, pemahaman, nilai, dan proyek.
 *
 * Fungsi murni: tidak mengimpor Dexie, tidak memakai jam sistem, dan tidak
 * menghitung ulang skor dengan rumus sendiri. Semua aturan skor memakai
 * `lib/engagement` agar angkanya sama dengan layar lain dan laporan. Data lama
 * dengan model skor 1 tidak pernah dicampur dengan model 2 (D27).
 */
import type { IaEeProject, Session } from "../db/types";
import {
  currentEngagementScoreModelVersion, engagementAverage, scoreLabel,
  sessionEngagementScore, sessionsForEngagementScoreModel,
} from "./engagement";
import { getResponseTag } from "./responseTaxonomy";
import { projectProgress, type ProjectState } from "./projectTypes";
import { barisPerbandingan } from "../screens/studentDetail/perbandinganNilaiRows";

export interface CockpitScorePoint {
  sessionId: string;
  date: string;
  score: number;
}

export interface CockpitEngagement {
  modelVersion: 1 | 2;
  lastScore: number | null;
  lastScoreLabel: string | null;
  counted: number;
  total: number;
  noObservation: number;
  denominatorLabel: string;
  recentScores: CockpitScorePoint[];
}

export interface CockpitUnderstanding {
  latestLabel: string | null;
  distribution: { label: string; count: number }[];
  answered: number;
  total: number;
}

export interface CockpitGradeTrend {
  totalRows: number;
  compared: number;
  up: number;
  down: number;
  same: number;
  direction: "naik" | "turun" | "sama" | null;
  latest: {
    date: string;
    konteks: string;
    predicted: string;
    actual: string;
    arah?: "naik" | "turun" | "sama";
  } | null;
  summary: string;
}

export interface CockpitProjectStatus {
  code: "IA" | "EE";
  exists: boolean;
  projectCount: number;
  state: ProjectState | "tidak-ada";
  done: number;
  total: number;
  percent: number;
  label: string;
}

export interface StudentCockpit {
  engagement: CockpitEngagement;
  understanding: CockpitUnderstanding;
  gradeTrend: CockpitGradeTrend;
  projects: {
    ia: CockpitProjectStatus;
    ee: CockpitProjectStatus;
  };
  decision: string;
}

export interface StudentCockpitInput {
  sessions: readonly Session[];
  projects: readonly Pick<IaEeProject, "type" | "milestones">[];
}

function understandingLabel(responseTag: string | undefined): string {
  const raw = (responseTag ?? "").trim();
  if (!raw) return "Belum dicatat";
  return getResponseTag(raw)?.label ?? raw;
}

function summarizeProject(
  projects: readonly Pick<IaEeProject, "type" | "milestones">[],
  code: "IA" | "EE",
): CockpitProjectStatus {
  const matching = projects.filter((project) => project.type === code);
  if (matching.length === 0) {
    return {
      code,
      exists: false,
      projectCount: 0,
      state: "tidak-ada",
      done: 0,
      total: 0,
      percent: 0,
      label: `Belum ada proyek ${code}`,
    };
  }
  const milestones = matching.flatMap((project) => project.milestones);
  const progress = projectProgress({ milestones });
  return {
    code,
    exists: true,
    projectCount: matching.length,
    state: progress.state,
    done: progress.done,
    total: progress.total,
    percent: progress.percent,
    label: matching.length === 1 ? progress.label : `${matching.length} proyek · ${progress.label}`,
  };
}

export function buildStudentCockpit({ sessions, projects }: StudentCockpitInput): StudentCockpit {
  const engSessions = sessions
    .filter((session) => session.engagement != null)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const modelVersion = currentEngagementScoreModelVersion(engSessions);
  const modelSessions = sessionsForEngagementScoreModel(engSessions, modelVersion);
  const coverage = engagementAverage(modelSessions);

  const scored = modelSessions
    .map((session) => ({ session, score: sessionEngagementScore(session) }))
    .filter((entry): entry is { session: Session; score: number } => entry.score != null);
  const last = scored[scored.length - 1];
  const lastScore = last?.score ?? null;
  const lastScoreLabel = lastScore != null ? scoreLabel(lastScore).text : null;

  const denominatorLabel = coverage.total === 0
    ? "Belum ada sesi yang mencatat kondisi."
    : coverage.counted === 0
      ? `0 dari ${coverage.total} sesi model ini berdata`
      : `${coverage.counted} dari ${coverage.total} sesi model ini berdata`
        + (coverage.noObservation > 0 ? ` · ${coverage.noObservation} tanpa pengamatan` : "");

  const understandingCounts = new Map<string, number>();
  let answered = 0;
  for (const session of modelSessions) {
    const raw = (session.responseTag ?? "").trim();
    if (raw) answered += 1;
    const label = understandingLabel(session.responseTag);
    understandingCounts.set(label, (understandingCounts.get(label) ?? 0) + 1);
  }
  const distribution = [...understandingCounts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const latestSession = modelSessions[modelSessions.length - 1];
  const latestUnderstanding = latestSession
    ? understandingLabel(latestSession.responseTag)
    : null;

  const gradeRows = barisPerbandingan(sessions);
  const comparedRows = gradeRows.filter((row) => row.arah !== undefined);
  const direction = comparedRows[0]?.arah ?? null;
  const up = comparedRows.filter((row) => row.arah === "naik").length;
  const down = comparedRows.filter((row) => row.arah === "turun").length;
  const same = comparedRows.filter((row) => row.arah === "sama").length;
  const latestGrade = gradeRows[0]
    ? {
        date: gradeRows[0].date,
        konteks: gradeRows[0].konteks,
        predicted: gradeRows[0].predicted,
        actual: gradeRows[0].actual,
        arah: gradeRows[0].arah,
      }
    : null;

  let gradeSummary: string;
  if (gradeRows.length === 0) {
    gradeSummary = "Belum ada sesi dengan prediksi atau nilai akhir.";
  } else if (comparedRows.length === 0) {
    gradeSummary = `${gradeRows.length} sesi bernilai, belum ada pasangan prediksi dan nilai akhir yang sebanding.`;
  } else {
    gradeSummary = `${up} naik · ${down} turun · ${same} sama dari ${comparedRows.length} sesi berpasangan.`;
  }

  const ia = summarizeProject(projects, "IA");
  const ee = summarizeProject(projects, "EE");

  const decisionParts: string[] = [];
  if (coverage.counted > 0 && lastScore != null) {
    decisionParts.push(`Skor keterlibatan terakhir ${lastScore}/10 dari ${coverage.counted} sesi berdata`);
  } else if (engSessions.length > 0) {
    decisionParts.push("Belum ada skor keterlibatan yang bisa dihitung");
  }
  if (latestUnderstanding && latestUnderstanding !== "Belum dicatat") {
    decisionParts.push(`pemahaman terakhir: ${latestUnderstanding}`);
  }
  if (ia.exists || ee.exists) {
    decisionParts.push(`proyek: IA ${ia.exists ? ia.label : "belum ada"}, EE ${ee.exists ? ee.label : "belum ada"}`);
  }
  const decision = decisionParts.length === 0
    ? "Belum ada data keterlibatan, nilai, atau proyek untuk diringkas."
    : `${decisionParts.join("; ")}.`;

  return {
    engagement: {
      modelVersion,
      lastScore,
      lastScoreLabel,
      counted: coverage.counted,
      total: coverage.total,
      noObservation: coverage.noObservation,
      denominatorLabel,
      recentScores: scored.slice(-6).map(({ session, score }) => ({
        sessionId: session.id,
        date: session.date,
        score,
      })),
    },
    understanding: {
      latestLabel: latestUnderstanding,
      distribution,
      answered,
      total: modelSessions.length,
    },
    gradeTrend: {
      totalRows: gradeRows.length,
      compared: comparedRows.length,
      up,
      down,
      same,
      direction,
      latest: latestGrade,
      summary: gradeSummary,
    },
    projects: { ia, ee },
    decision,
  };
}
