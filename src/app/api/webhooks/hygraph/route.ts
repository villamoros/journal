import { randomUUID } from "node:crypto";
import { ZodError } from "zod";

import { parseHygraphEvent } from "@/modules/editorial/webhooks/hygraph-event";
import { readServerEnv } from "@/shared/config/env";
import { logger } from "@/shared/observability/logger";
import { verifyHygraphWebhookSignature } from "@/shared/security/hygraph-webhook";
import { getSupabaseAdminClient } from "@/shared/supabase/admin";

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
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("webhook_events").insert({
      provider: "hygraph",
      idempotency_key: event.idempotencyKey,
      event_type: event.eventType,
      metadata: event.metadata,
      status: "received",
    });

    if (error?.code === "23505") {
      logger.info({ requestId, operation: "hygraph.webhook", duplicate: true });
      return Response.json({ accepted: true, duplicate: true, requestId }, { status: 200 });
    }

    if (error) {
      throw error;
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
