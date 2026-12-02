import { expect, it, vi } from "vitest";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { consumeAnonymousQuota, limitAnonymousRequest } from "./anonymous-rate-limit";

const postgres = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/shared/db/postgres", () => ({ postgres }));

it("ignores client-chosen forwarding headers outside Vercel", async () => {
  vi.stubEnv("VERCEL", "");
  try {
    const request = new Request("http://localhost/api/privacy", { headers: { "x-vercel-forwarded-for": "192.0.2.1" } });
    await expect(limitAnonymousRequest(request, "privacy")).resolves.toBeUndefined();
  } finally {
    vi.unstubAllEnvs();
  }
});

it.skipIf(!hasTestPostgres)("counts concurrent requests atomically and resets separate buckets on expiry", async () => {
  const { db, close } = await testPostgres();
  try {
    const minute = Date.UTC(2026, 11, 2, 12);
    const address = "192.0.2.1";
    const secret = "local-test-secret";
    const quotas = await Promise.all(Array.from({ length: 24 }, () =>
      consumeAnonymousQuota(db, "privacy", address, secret, minute + 1000)));
    expect(quotas.filter((result) => result === null)).toHaveLength(20);
    expect(quotas.filter((result) => result === 59)).toHaveLength(4);
    await expect(consumeAnonymousQuota(db, "privacy", "192.0.2.2", secret, minute)).resolves.toBeNull();
    await expect(consumeAnonymousQuota(db, "editorial", address, secret, minute)).resolves.toBeNull();
    await expect(consumeAnonymousQuota(db, "privacy", address, secret, minute + 60_000)).resolves.toBeNull();
    const windows = await db.query("SELECT bucket FROM anonymous_rate_windows WHERE route = 'privacy'");
    expect(windows.rows).toHaveLength(3);
    expect(new Set(windows.rows.map(({ bucket }) => bucket)).size).toBe(3);
    expect(windows.rows.every(({ bucket }) => /^[a-f0-9]{64}$/.test(bucket))).toBe(true);
    await consumeAnonymousQuota(db, "privacy", address, secret, minute + 12 * 60_000);
    expect((await db.query("SELECT bucket FROM anonymous_rate_windows")).rows).toHaveLength(1);

    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("CLERK_SECRET_KEY", secret);
    postgres.mockReturnValue(db);
    const clock = vi.spyOn(Date, "now").mockReturnValue(minute + 13 * 60_000);
    const request = new Request("https://journal.example.test/api/privacy", { headers: { "x-vercel-forwarded-for": address } });
    try {
      await Promise.all(Array.from({ length: 20 }, () => limitAnonymousRequest(request, "privacy")));
      const restricted = await limitAnonymousRequest(request, "privacy");
      expect(restricted?.status).toBe(429);
      expect(Number(restricted?.headers.get("retry-after"))).toBe(60);
      expect(restricted?.headers.get("cache-control")).toBe("private, no-store");
      await expect(restricted?.json()).resolves.toEqual({ error: "rate_limited" });
    } finally {
      clock.mockRestore();
    }
  } finally {
    vi.unstubAllEnvs();
    postgres.mockReset();
    await close();
  }
}, 15_000);
