import { randomUUID } from "node:crypto";

import { readHealth } from "@/shared/observability/health";
import { logger } from "@/shared/observability/logger";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  let status: string = "unavailable";
  let ready = false;
  try {
    const health = await readHealth();
    ({ status, ready } = health);
    if (!ready) logger.warn({ requestId, operation: "health.read", checks: health.checks });
  } catch {
    logger.warn({ requestId, operation: "health.read", reason: "configuration_invalid" });
  }
  return Response.json({ status, ready, requestId }, {
    status: ready ? 200 : 503,
    headers: { "cache-control": "no-store", "x-request-id": requestId },
  });
}
