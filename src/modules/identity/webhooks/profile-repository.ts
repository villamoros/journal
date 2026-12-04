import "server-only";

import { postgres, transaction } from "@/shared/db/postgres";
import { isDeletedAccount, lockAccount } from "@/modules/identity/account-state";
import { removeAccountData } from "@/modules/privacy/account-retention";
import type { ClerkProfileCommand } from "./clerk-profile-event";

export function applyClerkProfileEvent(command: ClerkProfileCommand, db = postgres()) {
  return transaction(db, async (client) => {
    await lockAccount(client, command.clerkUserId);
    const alreadyDeleted = await isDeletedAccount(client, command.clerkUserId);
    const event = await client.query(`
      INSERT INTO webhook_events (provider, idempotency_key, event_type, metadata, status)
      VALUES ('clerk', $1, $2, jsonb_strip_nulls(jsonb_build_object('clerk_user_id', $3::text)), 'processing')
      ON CONFLICT DO NOTHING
    `, [command.eventId, command.eventType, alreadyDeleted || command.deleted ? null : command.clerkUserId]);
    if (!event.rowCount) return "duplicate";
    const profile = await client.query(`
      INSERT INTO profiles (clerk_user_id, display_name, avatar_url, source_updated_at_ms, event_at_ms, deleted)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (clerk_user_id) DO UPDATE SET display_name = excluded.display_name, avatar_url = excluded.avatar_url,
        source_updated_at_ms = excluded.source_updated_at_ms, event_at_ms = excluded.event_at_ms, deleted = excluded.deleted
      WHERE profiles.event_at_ms <= excluded.event_at_ms
        AND (excluded.deleted OR (NOT profiles.deleted AND profiles.source_updated_at_ms <= excluded.source_updated_at_ms))
    `, [command.clerkUserId, command.displayName, command.avatarUrl, command.sourceUpdatedAtMs ?? command.eventTimestampMs,
      command.eventTimestampMs, command.deleted]);
    const retention = profile.rowCount && command.deleted ? await removeAccountData(client, command.clerkUserId) : null;
    const outcome = profile.rowCount ? (command.deleted ? "deleted" : "upserted") : "stale";
    await client.query(`
      UPDATE webhook_events SET status = 'processed', metadata = metadata || jsonb_strip_nulls(jsonb_build_object('outcome', $2::text, 'retention', $3::jsonb))
      WHERE provider = 'clerk' AND idempotency_key = $1
    `, [command.eventId, outcome, retention ? JSON.stringify(retention) : null]);
    return outcome;
  });
}
