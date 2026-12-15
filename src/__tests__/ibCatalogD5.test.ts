import { describe, expect, it } from "vitest";
import { IB_TOPICS } from "../lib/ibTopics";
import { IB_MYP_SUBJECTS } from "../lib/ibSubjects";

const unitsOf = (subject: string) =>
  [...new Set(IB_TOPICS.filter((t) => t.subject === subject && t.level === "DP").map((t) => t.unit))];

const topicCount = (subject: string, unit: string) =>
  IB_TOPICS.filter((t) => t.subject === subject && t.level === "DP" && t.unit === unit).length;

describe("katalog IB DP — kelengkapan dari subject brief resmi (D5)", () => {
  it("Biologi memuat empat tema 2025, experimental programme, dan unit lama tetap ada", () => {
    const units = unitsOf("Biology");
    expect(units).toEqual(expect.arrayContaining([
      "2025 — Unity and diversity",
      "2025 — Form and function",
      "2025 — Interaction and interdependence",
      "2025 — Continuity and change",
      "2025 — Experimental programme",
      "1 — Cell Biology",
    ]));
    expect(topicCount("Biology", "2025 — Unity and diversity")).toBe(9);
    expect(topicCount("Biology", "2025 — Form and function")).toBe(10);
    expect(topicCount("Biology", "2025 — Interaction and interdependence")).toBe(9);
    expect(topicCount("Biology", "2025 — Continuity and change")).toBe(12);
    expect(topicCount("Biology", "2025 — Experimental programme")).toBe(3);
  });

  it("Kimia memuat enam komponen 2025 dengan 22 subtopik", () => {
    const units = unitsOf("Chemistry").filter((u) => u.startsWith("2025 — "));
    expect(units).toHaveLength(6);
    expect(units.reduce((n, u) => n + topicCount("Chemistry", u), 0)).toBe(22);
  });

  it("Fisika memuat tema A–E 2025 dengan 24 topik", () => {
    const units = unitsOf("Physics").filter((u) => u.startsWith("2025 — "));
    expect(units).toEqual([
      "2025 — A: Space, time and motion",
      "2025 — B: The particulate nature of matter",
      "2025 — C: Wave behaviour",
      "2025 — D: Fields",
      "2025 — E: Nuclear and quantum physics",
    ]);
    expect(units.reduce((n, u) => n + topicCount("Physics", u), 0)).toBe(24);
  });

  it("setiap Bahasa B memuat lima tema resmi Language B", () => {
    for (const subject of ["English B", "French B", "Spanish B", "Mandarin B", "Bahasa Indonesia B"]) {
      const units = unitsOf(subject).filter((u) => u.startsWith("2020 — "));
      expect(units).toHaveLength(5);
      expect(units.reduce((n, u) => n + topicCount(subject, u), 0)).toBe(29);
    }
  });

  it("TOK memuat core theme, lima optional themes, dan lima areas of knowledge", () => {
    expect(topicCount("Theory of Knowledge", "2022 — Core theme")).toBe(1);
    expect(topicCount("Theory of Knowledge", "2022 — Optional themes")).toBe(5);
    expect(topicCount("Theory of Knowledge", "2022 — Areas of knowledge")).toBe(5);
  });

  it("delapan kelompok mapel MYP tetap sesuai daftar resmi", () => {
    expect(IB_MYP_SUBJECTS).toHaveLength(8);
  });
});
