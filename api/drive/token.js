// Vercel serverless function: relay refresh-token → access-token Google Drive.
//
// Tujuan: memungkinkan app mendapat access-token TANPA popup Google, sehingga
// backup bisa SENYAP (tanpa tap) saat app dibuka & sudah waktunya. Data backup
// tetap dibuat DI PERANGKAT (server tak pernah melihat data murid) — endpoint ini
// HANYA menukar token.
//
// Aman-default: kalau env belum lengkap atau secret terlalu pendek → 503 (fitur
// mati, tak ada efek).
// Proteksi: header `x-backup-secret` harus cocok dgn env BACKUP_API_SECRET
// (dibandingkan constant-time), rate limit per IP, dan Cache-Control: no-store.
// CORS browser tak cukup karena pemanggil non-browser bisa membaca respons.
//
// Env yang dibutuhkan (set di Vercel → Project → Settings → Environment Variables):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, BACKUP_API_SECRET
// Lihat docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md untuk cara mendapatkan GOOGLE_REFRESH_TOKEN.

import { createHash, timingSafeEqual } from "node:crypto";

// Secret relay adalah satu-satunya penjaga endpoint yang bisa mencetak access
// token Drive milik pemilik. Tolak secret pendek/lemah (fail closed).
export const MIN_SECRET_LENGTH = 32;

// Rem dasar per-IP di memori instance: memperlambat tebakan secret relay.
// (Di produksi sebaiknya dilengkapi rate limit edge/Vercel Firewall.)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateBuckets = new Map();

function ipPemanggil(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function kenaRateLimit(req, now = Date.now()) {
  const key = ipPemanggil(req);
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

/** Perbandingan constant-time (anti timing-attack). Di-hash dulu agar panjang sama. */
function secretMatches(candidate, expected) {
  if (typeof candidate !== "string" || candidate.length === 0) return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  // Token akses tidak boleh tersimpan di cache CDN/proxy mana pun.
  if (typeof res.setHeader === "function") {
    res.setHeader("Cache-Control", "no-store");
  }

  if (req.method !== "POST") {
    if (typeof res.setHeader === "function") res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (kenaRateLimit(req)) {
    if (typeof res.setHeader === "function") {
      res.setHeader("Retry-After", String(Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)));
    }
    res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi sebentar lagi." });
    return;
  }

  const {
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REFRESH_TOKEN,
    BACKUP_API_SECRET,
  } = process.env;

  if (
    !GOOGLE_CLIENT_ID ||
    !GOOGLE_CLIENT_SECRET ||
    !GOOGLE_REFRESH_TOKEN ||
    typeof BACKUP_API_SECRET !== "string" ||
    BACKUP_API_SECRET.length < MIN_SECRET_LENGTH
  ) {
    res.status(503).json({ error: "Backup relay belum dikonfigurasi di server." });
    return;
  }

  if (!secretMatches(req.headers?.["x-backup-secret"], BACKUP_API_SECRET)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const body = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    });
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    let data;
    try {
      data = await r.json();
    } catch {
      data = undefined;
    }
    if (!r.ok || typeof data?.access_token !== "string" || !data.access_token) {
      // Jangan bocorkan detail dari Google (bisa memuat petunjuk rahasia).
      res.status(502).json({ error: "Gagal menukar token" });
      return;
    }
    // Hanya kembalikan access-token & masa berlaku — JANGAN bocorkan refresh-token.
    res.status(200).json({ access_token: data.access_token, expires_in: data.expires_in });
  } catch {
    res.status(500).json({ error: "Kesalahan server" });
  }
}
