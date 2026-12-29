// Pemindai rahasia untuk hasil build (`dist/`).
//
// Tujuan: gagal-cepat bila bundel produksi memuat kredensial, token, atau
// placeholder env yang tidak boleh ikut ke klien. Skrip ini TIDAK mencetak nilai
// rahasia — hanya nama berkas, jenis temuan, dan nama env.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");

if (!fs.existsSync(dist)) {
  console.error("verify-production-build: folder dist/ tidak ada — jalankan `npm run build` dulu.");
  process.exit(1);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(dist).filter((f) => /\.(?:js|mjs|css|html|json|webmanifest|svg|txt)$/i.test(f));
const findings = [];

const patterns = [
  { name: "Google OAuth client secret", re: /GOCSPX-[A-Za-z0-9_-]{10,}/ },
  { name: "Google refresh token", re: /1\/\/0[A-Za-z0-9_-]{20,}/ },
  { name: "Google access token", re: /ya29\.[A-Za-z0-9_-]{20,}/ },
  { name: "Google API key", re: /AIza[0-9A-Za-z_-]{35}/ },
  { name: "Private key block", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "GitHub token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
];

// Nilai env server-only yang tidak boleh muncul di bundel klien.
const secretEnvNames = [
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REFRESH_TOKEN",
  "BACKUP_API_SECRET",
  "DEEPSEEK_API_KEY",
  "OPENAI_API_KEY",
  "VERCEL_TOKEN",
  "GITHUB_TOKEN",
];
const envSecrets = secretEnvNames
  .map((name) => ({ name, value: process.env[name] }))
  .filter((x) => typeof x.value === "string" && x.value.length >= 8);

const clientId = process.env.VITE_GOOGLE_CLIENT_ID;
if (typeof clientId === "string" && /GANTI|YOUR_|PLACEHOLDER|EXAMPLE|xxx/i.test(clientId)) {
  findings.push("VITE_GOOGLE_CLIENT_ID tampak seperti placeholder (nilai tidak dicetak).");
}

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(dist, file);
  for (const { name, re } of patterns) {
    if (re.test(text)) findings.push(`${rel}: cocok pola ${name}`);
  }
  for (const { name, value } of envSecrets) {
    if (text.includes(value)) findings.push(`${rel}: memuat nilai env ${name}`);
  }
}

for (const required of ["index.html", "sw.js", "manifest.webmanifest"]) {
  if (!fs.existsSync(path.join(dist, required))) {
    findings.push(`Berkas wajib hasil build hilang: ${required}`);
  }
}

if (findings.length > 0) {
  console.error("verify-production-build: GAGAL");
  for (const f of findings) console.error(`- ${f}`);
  process.exit(1);
}

console.log(
  `verify-production-build: OK — ${files.length} berkas dipindai, ` +
  `${patterns.length} pola rahasia, ${envSecrets.length} nilai env server diperiksa.`,
);
