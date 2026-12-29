// Anggaran ukuran bundel hasil build (`dist/assets/`).
//
// Batas memberi ruang tumbuh yang wajar tetapi menangkap regresi besar
// (mis. pustaka berat ikut masuk chunk utama tanpa lazy-load).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = process.cwd();
const assetsDir = path.join(root, "dist", "assets");

if (!fs.existsSync(assetsDir)) {
  console.error("verify-bundle-budget: folder dist/assets tidak ada — jalankan `npm run build` dulu.");
  process.exit(1);
}

const BUDGET = {
  totalRawBytes: 5_500_000,
  totalGzipBytes: 3_000_000,
  largestFileGzipBytes: 400_000,
};

const files = fs
  .readdirSync(assetsDir, { withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => e.name);

let totalRaw = 0;
let totalGzip = 0;
let largest = { name: "", gzip: 0 };
for (const name of files) {
  const buf = fs.readFileSync(path.join(assetsDir, name));
  totalRaw += buf.length;
  const gzip = zlib.gzipSync(buf, { level: 9 }).length;
  totalGzip += gzip;
  if (gzip > largest.gzip) largest = { name, gzip };
}

const failures = [];
if (totalRaw > BUDGET.totalRawBytes) {
  failures.push(`total mentah ${totalRaw} B > batas ${BUDGET.totalRawBytes} B`);
}
if (totalGzip > BUDGET.totalGzipBytes) {
  failures.push(`total gzip ${totalGzip} B > batas ${BUDGET.totalGzipBytes} B`);
}
if (largest.gzip > BUDGET.largestFileGzipBytes) {
  failures.push(`berkas terbesar ${largest.name} (${largest.gzip} B gzip) > batas ${BUDGET.largestFileGzipBytes} B`);
}

if (failures.length > 0) {
  console.error("verify-bundle-budget: GAGAL");
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}

console.log(
  `verify-bundle-budget: OK — ${files.length} berkas, total mentah ${(totalRaw / 1e6).toFixed(2)} MB, ` +
  `total gzip ${(totalGzip / 1e6).toFixed(2)} MB, terbesar ${largest.name} (${(largest.gzip / 1e3).toFixed(1)} kB gzip).`,
);
