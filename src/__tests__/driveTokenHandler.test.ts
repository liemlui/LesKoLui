/**
 * Penjaga endpoint relay token Google Drive (`api/drive/token`).
 *
 * Mengikat kontrak keamanan default: no-store, hanya POST, fail-closed saat env
 * belum lengkap/secret pendek, 401 generik untuk secret salah, error generik
 * tanpa detail Google/internal, tidak pernah mengembalikan refresh token, dan
 * rate limit per IP (429 + Retry-After).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { MIN_SECRET_LENGTH } from "../../api/drive/token.js";

interface ResBuatan {
  code: number;
  body: unknown;
  headers: Record<string, string>;
  status(code: number): ResBuatan;
  json(body: unknown): ResBuatan;
  setHeader(key: string, value: string): ResBuatan;
}

function resBuatan(): ResBuatan {
  const res: ResBuatan = {
    code: 0,
    body: undefined,
    headers: {},
    status(code) {
      res.code = code;
      return res;
    },
    json(body) {
      res.body = body;
      return res;
    },
    setHeader(key, value) {
      res.headers[key] = value;
      return res;
    },
  };
  return res;
}

const SECRET_UJI = `rahasia-uji-${"a".repeat(40)}`;

function reqBuatan(method: string, secret: string | undefined, ip: string) {
  return {
    method,
    headers: {
      ...(secret === undefined ? {} : { "x-backup-secret": secret }),
      "x-forwarded-for": ip,
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id-uji.apps.googleusercontent.com");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret-uji");
  vi.stubEnv("GOOGLE_REFRESH_TOKEN", "refresh-token-uji");
  vi.stubEnv("BACKUP_API_SECRET", SECRET_UJI);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("endpoint relay token Google Drive", () => {
  it("menolak method selain POST dengan 405 + no-store + Allow", async () => {
    const res = resBuatan();
    await handler(reqBuatan("GET", SECRET_UJI, "10.0.1.1"), res);
    expect(res.code).toBe(405);
    expect(res.headers["Cache-Control"]).toBe("no-store");
    expect(res.headers.Allow).toBe("POST");
  });

  it("fail-closed 503 saat env wajib kosong", async () => {
    vi.stubEnv("GOOGLE_REFRESH_TOKEN", "");
    const res = resBuatan();
    await handler(reqBuatan("POST", SECRET_UJI, "10.0.1.2"), res);
    expect(res.code).toBe(503);
    expect(res.headers["Cache-Control"]).toBe("no-store");
    expect(res.body).toEqual({ error: "Backup relay belum dikonfigurasi di server." });
  });

  it("fail-closed 503 saat BACKUP_API_SECRET lebih pendek dari batas minimum", async () => {
    vi.stubEnv("BACKUP_API_SECRET", "x".repeat(MIN_SECRET_LENGTH - 1));
    const res = resBuatan();
    await handler(reqBuatan("POST", "x".repeat(MIN_SECRET_LENGTH - 1), "10.0.1.3"), res);
    expect(res.code).toBe(503);
  });

  it("membalas 401 generik untuk secret kosong/salah tanpa memanggil Google", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res1 = resBuatan();
    await handler(reqBuatan("POST", undefined, "10.0.1.4"), res1);
    const res2 = resBuatan();
    await handler(reqBuatan("POST", "secret-salah", "10.0.1.5"), res2);
    expect(res1.code).toBe(401);
    expect(res2.code).toBe(401);
    expect(res1.body).toEqual({ error: "Unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menukar token sukses hanya mengembalikan access_token + expires_in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ access_token: "access-uji", expires_in: 3600, refresh_token: "jangan-dikembalikan" }),
      ),
    );
    const res = resBuatan();
    await handler(reqBuatan("POST", SECRET_UJI, "10.0.1.6"), res);
    expect(res.code).toBe(200);
    expect(res.headers["Cache-Control"]).toBe("no-store");
    expect(res.body).toEqual({ access_token: "access-uji", expires_in: 3600 });
    expect(JSON.stringify(res.body)).not.toContain("jangan-dikembalikan");
  });

  it("meneruskan kegagalan Google sebagai 502 generik tanpa detail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          { error: "invalid_grant", error_description: "Token has been expired or revoked - detail internal" },
          400,
        ),
      ),
    );
    const res = resBuatan();
    await handler(reqBuatan("POST", SECRET_UJI, "10.0.1.7"), res);
    expect(res.code).toBe(502);
    expect(res.body).toEqual({ error: "Gagal menukar token" });
    expect(JSON.stringify(res.body)).not.toMatch(/invalid_grant|expired|revoked|detail/i);
  });

  it("membalas 500 generik saat fetch melempar error internal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("rahasia internal jangan bocor");
      }),
    );
    const res = resBuatan();
    await handler(reqBuatan("POST", SECRET_UJI, "10.0.1.8"), res);
    expect(res.code).toBe(500);
    expect(res.body).toEqual({ error: "Kesalahan server" });
    expect(JSON.stringify(res.body)).not.toContain("rahasia internal");
  });

  it("membatasi 30 request per menit per IP lalu 429 + Retry-After", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "invalid_grant" }, 400)));
    const ip = "10.0.1.9";
    for (let i = 0; i < 30; i++) {
      const terakhir = resBuatan();
      await handler(reqBuatan("POST", "secret-salah", ip), terakhir);
      expect(terakhir.code).toBe(401);
    }
    const kena = resBuatan();
    await handler(reqBuatan("POST", "secret-salah", ip), kena);
    expect(kena.code).toBe(429);
    expect(kena.headers["Retry-After"]).toBe("60");
    expect(kena.headers["Cache-Control"]).toBe("no-store");
  });
});
