import { randomUUID } from "node:crypto";

import { getIntegrationStatus } from "@/shared/config/env";
import { postgres } from "@/shared/db/postgres";
import { logger } from "@/shared/observability/logger";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const integrations = getIntegrationStatus();
  let databaseReady = false;
  if (integrations.postgres.configured) {
    try {
      const result = await postgres().query(`SELECT to_regclass('journal_migrations') IS NOT NULL
        AND to_regclass('reader_state') IS NOT NULL AND to_regclass('privacy_receipts') IS NOT NULL AS ready`);
      databaseReady = result.rows[0].ready === true;
    } catch {
      databaseReady = false;
    }
  }
  const ready = databaseReady && Object.values(integrations).every((integration) => integration.configured);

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
      databaseReady,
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
