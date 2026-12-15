#!/usr/bin/env node
/**
 * K15 — pengukuran sebaran alami skor sesi dari ekspor CSV aplikasi.
 *
 * Yang dapat diukur dari ekspor yang tersedia hanya kolom `Skor` (nilai lama,
 * bilangan bulat). Kolom indikator D27 (prepared/focused/activeAsking dan
 * drowsy/playingPhone/restless/offTask) tidak ada di ekspor ini, sehingga
 * frekuensi pasangan (P, N) tidak dapat direkonstruksi. Skrip mencetak batas itu
 * secara eksplisit alih-alih menebak P/N dari skor.
 *
 * Jalankan:
 *   node scripts/measure-k15.mjs [berkas-csv] [--self-test]
 * Data ekspor asli tidak disalin ke repo; keluaran skrip hanya agregat.
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

/** Parse satu baris CSV sederhana (kutip ganda, koma di dalam kutip). */
export function parseCsvRow(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { cells.push(cur); cur = ""; }
    else cur += ch;
  }
  cells.push(cur);
  return cells;
}

/** Ambil baris-baris bagian SESI (tanpa header) dari teks ekspor. */
export function sessionRows(csvText) {
  const lines = csvText.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.trim() === "### SESI");
  if (start < 0) throw new Error("Bagian ### SESI tidak ditemukan");
  const header = parseCsvRow(lines[start + 1] ?? "");
  const rows = [];
  for (let i = start + 2; i < lines.length; i++) {
    if (lines[i].startsWith("### ")) break;
    if (!lines[i].trim()) continue;
    rows.push(parseCsvRow(lines[i]));
  }
  return { header, rows };
}

/**
 * Ukur sebaran skor. `score` dianggap angka hanya bila seluruh isinya angka
 * (desimal diperbolehkan); selain itu dihitung kosong.
 */
export function measure(csvText) {
  const { header, rows } = sessionRows(csvText);
  const col = (name) => {
    const idx = header.indexOf(name);
    if (idx < 0) throw new Error(`Kolom ${name} tidak ditemukan`);
    return idx;
  };
  const iScore = col("Skor");
  const iStatus = col("Status");
  const iDate = col("Tanggal");

  const scores = [];
  let done = 0;
  let doneScored = 0;
  let empty = 0;
  let nonEmptyNotNumeric = 0;
  const dates = [];
  const indicatorColumns = header.filter((h) =>
    /prepared|focused|activeAsking|drowsy|playingPhone|restless|offTask/i.test(h),
  );

  for (const row of rows) {
    const raw = (row[iScore] ?? "").trim();
    const isDone = (row[iStatus] ?? "").trim() === "DONE";
    if (isDone) done++;
    if (row[iDate]) dates.push(row[iDate]);
    if (raw === "") { empty++; continue; }
    const value = Number(raw);
    if (!Number.isFinite(value)) { nonEmptyNotNumeric++; continue; }
    scores.push(value);
    if (isDone) doneScored++;
  }

  const frek = {};
  for (const s of scores) frek[s] = (frek[s] ?? 0) + 1;
  dates.sort();
  return {
    sessions_total: rows.length,
    sessions_done: done,
    scored_total: scores.length,
    scored_done: doneScored,
    unscored: empty,
    non_numeric_score: nonEmptyNotNumeric,
    score_frequency: Object.fromEntries(Object.entries(frek).sort((a, b) => Number(a[0]) - Number(b[0]))),
    score_min: scores.length ? Math.min(...scores) : null,
    score_max: scores.length ? Math.max(...scores) : null,
    score_mean: scores.length
      ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(3))
      : null,
    date_min: dates[0] ?? null,
    date_max: dates[dates.length - 1] ?? null,
    indicator_columns: indicatorColumns,
    pn_measurable: indicatorColumns.length > 0,
  };
}

function selfTest() {
  const csv = [
    "# contoh",
    "### MURID",
    "\"Nama\",\"Level\"",
    "\"A\",\"MYP\"",
    "### SESI",
    "\"Tanggal\",\"Murid\",\"Mapel\",\"Durasi (jam)\",\"Status\",\"Biaya\",\"Skor\",\"Catatan\"",
    "\"2026-01-02\",\"A\",\"Math\",\"1\",\"DONE\",\"100\",\"7\",\"catatan, dengan koma\"",
    "\"2026-01-03\",\"A\",\"Math\",\"1\",\"DONE\",\"100\",\"7\",\"\"",
    "\"2026-01-04\",\"A\",\"Math\",\"1\",\"DONE\",\"100\",\"\",\"\"",
    "\"2026-01-05\",\"A\",\"Math\",\"1\",\"SCHEDULED\",\"100\",\"9\",\"\"",
    "### TAGIHAN",
    "\"x\"",
  ].join("\n");
  const m = measure(csv);
  assert.equal(m.sessions_total, 4);
  assert.equal(m.sessions_done, 3);
  assert.equal(m.scored_total, 3);
  assert.equal(m.scored_done, 2);
  assert.equal(m.unscored, 1);
  assert.deepEqual(m.score_frequency, { "7": 2, "9": 1 });
  assert.equal(m.pn_measurable, false);
  assert.equal(m.date_min, "2026-01-02");
  assert.equal(m.date_max, "2026-01-05");
  // Baris "catatan, dengan koma" tidak boleh bergeser kolom.
  const { rows, header } = sessionRows(csv);
  assert.equal(header.indexOf("Catatan"), 7);
  assert.deepEqual(rows[0].slice(0, 7), ["2026-01-02", "A", "Math", "1", "DONE", "100", "7"]);
  console.log("measure-k15 self-test: OK");
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes("--self-test")) {
    selfTest();
  } else {
    const file = process.argv[2] ?? "leskolui-data-2026-08-23.csv";
    const text = fs.readFileSync(file, "utf8");
    console.log(JSON.stringify({ file: path.basename(file), ...measure(text) }, null, 2));
  }
}
