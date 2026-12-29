// Pemeriksa sinkron versi rilis: package.json = entri teratas CHANGELOG = baris rilis teratas.
//
// Tiga berkas rilis wajib berjalan bersama (ATURAN-AI §6): package.json,
// src/lib/version.ts, dan docs/RIWAYAT-RILIS.md. Skrip ini menolak versi yang
// berbeda di antara ketiganya.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const versionTs = fs.readFileSync(path.join(root, "src", "lib", "version.ts"), "utf8");
const riwayat = fs.readFileSync(path.join(root, "docs", "RIWAYAT-RILIS.md"), "utf8");

const changelogMatch = versionTs.match(/\{\s*version:\s*"v([^"]+)"/);
const riwayatMatch = riwayat.match(/^\|\s*\d{4}-\d{2}-\d{2}\s*\|\s*\*\*Rilis v([0-9.]+)/m);

const versions = {
  "package.json": String(pkg.version ?? ""),
  "src/lib/version.ts": changelogMatch?.[1] ?? "",
  "docs/RIWAYAT-RILIS.md": riwayatMatch?.[1] ?? "",
};

const missing = Object.entries(versions).filter(([, v]) => !v);
if (missing.length > 0) {
  console.error("check-version-sync: GAGAL — versi tidak ditemukan di: " + missing.map(([k]) => k).join(", "));
  process.exit(1);
}

const unique = new Set(Object.values(versions));
if (unique.size !== 1) {
  console.error("check-version-sync: GAGAL — versi tidak sinkron:");
  for (const [file, v] of Object.entries(versions)) console.error(`- ${file}: ${v}`);
  process.exit(1);
}

console.log(`check-version-sync: OK — v${versions["package.json"]} sinkron di 3 berkas.`);
