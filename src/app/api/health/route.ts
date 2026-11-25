import { randomUUID } from "node:crypto";

import { getIntegrationStatus } from "@/shared/config/env";
import { logger } from "@/shared/observability/logger";

export function GET(): Response {
  const requestId = randomUUID();
  const integrations = getIntegrationStatus();
  const ready = Object.values(integrations).every((integration) => integration.configured);

  logger.info({
    requestId,
    operation: "health.read",
    ready,
  });

  return Response.json(
    {
      status: ready ? "ok" : "degraded",
      ready,
      integrations,
      timestamp: new Date().toISOString(),
      requestId,
    },
    {
      status: 200,
      headers: {
        "cache-control": "no-store",
        "x-request-id": requestId,
      },
    },
  );
}
