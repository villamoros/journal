import "server-only";

import { createHmac, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type { Pool } from "pg";
import { postgres } from "@/shared/db/postgres";
import { logger } from "@/shared/observability/logger";

const limits = { editorial: 90, community: 90, privacy: 20 } as const;
type Route = keyof typeof limits;
let lastWarning = -Infinity;

export async function consumeAnonymousQuota(db: Pool, route: Route, address: string, secret: string, now = Date.now()) {
  const minute = Math.floor(now / 60_000);
  const bucket = createHmac("sha256", secret).update(`journal-rate-limit:${route}:${minute}:${address}`).digest("hex");
  const start = new Date(minute * 60_000);
  const result = await db.query(`
    WITH expired AS (
      SELECT route, bucket, window_start FROM anonymous_rate_windows WHERE window_start < $3::timestamptz - interval '10 minutes'
      ORDER BY window_start LIMIT 32 FOR UPDATE SKIP LOCKED
    ), cleanup AS (
      DELETE FROM anonymous_rate_windows AS target USING expired
      WHERE (target.route, target.bucket, target.window_start) = (expired.route, expired.bucket, expired.window_start)
    )
    INSERT INTO anonymous_rate_windows (route, bucket, window_start, requests) VALUES ($1, $2, $3, 1)
    ON CONFLICT (route, bucket, window_start) DO UPDATE SET requests = anonymous_rate_windows.requests + 1
    WHERE anonymous_rate_windows.requests < $4
    RETURNING requests`, [route, bucket, start, limits[route]]);
  return result.rowCount === 1 ? null : 60 - Math.floor((now % 60_000) / 1000);
}

export async function limitAnonymousRequest(request: Request, route: Route) {
  if (process.env.VERCEL !== "1") return;
  const address = request.headers.get("x-vercel-forwarded-for")?.trim();
  const secret = process.env.CLERK_SECRET_KEY?.trim();
  if (!address || !isIP(address) || !secret) return;
  try {
    const retryAfter = await consumeAnonymousQuota(postgres(), route, address, secret);
    if (retryAfter !== null) return Response.json({ error: "rate_limited" }, {
      status: 429, headers: { "retry-after": String(retryAfter), "cache-control": "private, no-store" },
    });
  } catch {
    if (Date.now() - lastWarning >= 60_000) {
      lastWarning = Date.now();
      logger.warn({ requestId: randomUUID(), operation: "anonymous_quota", route, result: "store_unavailable" });
    }
  }
}
