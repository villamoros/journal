import "server-only";

import { getIntegrationStatus } from "@/shared/config/env";
import { postgres } from "@/shared/db/postgres";
import { executeHygraphQuery } from "@/shared/graphql/hygraph";

async function databaseReady() {
  try {
    const result = await postgres().query<{ ready: boolean }>(`
      SELECT bool_and(to_regclass(required_table) IS NOT NULL) AS ready
      FROM unnest(ARRAY['journal_migrations', 'reader_state', 'profiles',
        'privacy_receipts', 'community_entries', 'community_reports',
        'community_audit', 'community_rate', 'webhook_events']) AS tables(required_table)
    `);
    return result.rows[0]?.ready === true;
  } catch {
    return false;
  }
}

async function editorialReady() {
  try {
    const result = await executeHygraphQuery<{ articleEditions?: unknown }>(
      "query EditorialReadiness { articleEditions(stage: PUBLISHED, first: 1) { id } }", {},
    );
    return Array.isArray(result.articleEditions);
  } catch {
    return false;
  }
}

export async function readHealth() {
  const integrations = getIntegrationStatus();
  const [database, editorial] = await Promise.all([
    integrations.postgres.configured && databaseReady(),
    integrations.hygraph.configured && editorialReady(),
  ]);
  const clerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() && process.env.CLERK_SECRET_KEY?.trim());
  const newsletter = Boolean(process.env.BREVO_API_KEY?.trim());
  const ready = database && editorial && clerk;
  const status = !ready ? "unavailable" : newsletter ? "ok" : "degraded";
  return {
    status, ready, checks: { database, editorial, clerkConfigured: clerk, newsletterConfigured: newsletter },
    integrations,
  };
}
