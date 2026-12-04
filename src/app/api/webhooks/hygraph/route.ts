import { randomUUID } from "node:crypto";
import { ZodError } from "zod";

import { parseHygraphEvent, updatesPublicEditorial } from "@/modules/editorial/webhooks/hygraph-event";
import { revalidateEditorialPublicPages } from "@/modules/editorial/revalidate";
import { announceSeriesPublication } from "@/modules/editorial/series-notifications";
import { readServerEnv } from "@/shared/config/env";
import { logger } from "@/shared/observability/logger";
import { verifyHygraphWebhookSignature } from "@/shared/security/hygraph-webhook";
import { postgres } from "@/shared/db/postgres";

export async function POST(request: Request): Promise<Response> {
  const requestId = randomUUID();
  const signatureHeader = request.headers.get("gcms-signature");
  const rawBody = await request.text();
  const env = readServerEnv();

  if (!env.HYGRAPH_WEBHOOK_SECRET) {
    logger.error({ requestId, operation: "hygraph.webhook", reason: "not_configured" });
    return Response.json({ error: "Webhook receiver is not configured", requestId }, { status: 503 });
  }

  if (
    !verifyHygraphWebhookSignature({
      rawBody,
      signatureHeader,
      secret: env.HYGRAPH_WEBHOOK_SECRET,
    })
  ) {
    logger.warn({ requestId, operation: "hygraph.webhook", reason: "invalid_signature" });
    return Response.json({ error: "Invalid webhook signature", requestId }, { status: 401 });
  }

  try {
    const event = parseHygraphEvent(rawBody, signatureHeader!);
    const result = await postgres().query(`
      INSERT INTO webhook_events (provider, idempotency_key, event_type, metadata)
      VALUES ('hygraph', $1, $2, $3) ON CONFLICT DO NOTHING
    `, [event.idempotencyKey, event.eventType, JSON.stringify(event.metadata)]);
    if (updatesPublicEditorial(event.metadata)) revalidateEditorialPublicPages();
    if (event.metadata.operation?.toUpperCase() === "PUBLISH" && event.metadata.modelApiId === "ArticleEdition" && event.metadata.hygraphId) {
      await announceSeriesPublication(event.metadata.hygraphId);
    }
    if (!result.rowCount) {
      logger.info({ requestId, operation: "hygraph.webhook", duplicate: true });
      return Response.json({ accepted: true, duplicate: true, requestId }, { status: 200 });
    }

    logger.info({ requestId, operation: "hygraph.webhook", accepted: true });
    return Response.json({ accepted: true, duplicate: false, requestId }, { status: 202 });
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof ZodError) {
      logger.warn({ requestId, operation: "hygraph.webhook", reason: "invalid_payload" });
      return Response.json({ error: "Invalid webhook payload", requestId }, { status: 400 });
    }

    logger.error({
      requestId,
      operation: "hygraph.webhook",
      reason: "persistence_failed",
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return Response.json({ error: "Webhook could not be persisted", requestId }, { status: 503 });
  }
}
