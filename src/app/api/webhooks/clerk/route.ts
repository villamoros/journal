import { randomUUID } from "node:crypto";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { v7 as uuidv7 } from "uuid";
import { ZodError } from "zod";

import { buildClerkProfileCommand } from "@/modules/identity/webhooks/clerk-profile-event";
import { getClerkWebhookSigningSecret } from "@/shared/config/env";
import { logger } from "@/shared/observability/logger";
import { getSupabaseAdminClient } from "@/shared/supabase/admin";

export async function POST(request: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const eventId = request.headers.get("svix-id");
  const signingSecret = getClerkWebhookSigningSecret();

  if (!signingSecret) {
    logger.error({ requestId, operation: "clerk.webhook", reason: "not_configured" });
    return Response.json({ error: "Webhook receiver is not configured", requestId }, { status: 503 });
  }

  if (!eventId) {
    logger.warn({ requestId, operation: "clerk.webhook", reason: "missing_event_id" });
    return Response.json({ error: "Missing webhook event ID", requestId }, { status: 400 });
  }

  let event: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    event = await verifyWebhook(request, { signingSecret });
  } catch (error) {
    logger.warn({
      requestId,
      operation: "clerk.webhook",
      reason: "invalid_signature",
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return Response.json({ error: "Invalid webhook signature", requestId }, { status: 400 });
  }

  try {
    const command = buildClerkProfileCommand(event, eventId, uuidv7());
    if (!command) {
      logger.info({ requestId, operation: "clerk.webhook", ignored: true, eventType: event.type });
      return Response.json({ accepted: true, ignored: true, requestId }, { status: 200 });
    }

    const { data, error } = await getSupabaseAdminClient().rpc("apply_clerk_profile_event", {
      p_event_id: command.eventId,
      p_event_type: command.eventType,
      p_event_timestamp_ms: command.eventTimestampMs,
      p_clerk_user_id: command.clerkUserId,
      p_profile_id: command.profileId,
      p_display_name: command.displayName,
      p_avatar_url: command.avatarUrl,
      p_source_updated_at_ms: command.sourceUpdatedAtMs,
      p_deleted: command.deleted,
    });

    if (error) {
      throw error;
    }

    logger.info({ requestId, operation: "clerk.webhook", outcome: data });
    return Response.json({ accepted: true, outcome: data, requestId }, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      logger.warn({ requestId, operation: "clerk.webhook", reason: "invalid_payload" });
      return Response.json({ error: "Invalid webhook payload", requestId }, { status: 400 });
    }

    logger.error({
      requestId,
      operation: "clerk.webhook",
      reason: "persistence_failed",
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return Response.json({ error: "Webhook could not be persisted", requestId }, { status: 503 });
  }
}
