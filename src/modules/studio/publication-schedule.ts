import "server-only";
import type { Pool, PoolClient } from "pg";
import { postgres, transaction } from "@/shared/db/postgres";
import { StudioError, type DraftEdition } from "./contracts";
import { assertStudioRevision } from "./import-operation";

type Schedule = {
  edition_id: string; revision: string; locale: "es" | "en"; slug: string; title: string; owner_id: string;
  scheduled_at: Date; attempts: number; status: "pending" | "failed" | "published" | "cancelled"; error_code: string | null;
};

export async function publicationSchedule(id: string, db: Pool = postgres()) {
  return (await db.query<Schedule>("SELECT * FROM studio_publication_schedules WHERE edition_id = $1 AND status IN ('pending', 'failed')", [id])).rows[0];
}

export async function listScheduledMonth(start: string, end: string, db: Pool = postgres()) {
  return (await db.query<Schedule>(`SELECT * FROM studio_publication_schedules WHERE status IN ('pending', 'failed')
    AND scheduled_at >= $1 AND scheduled_at < $2 ORDER BY scheduled_at, edition_id`, [start, end])).rows;
}

export async function plannedEditionIds(db: Pool = postgres()) {
  const { rows } = await db.query<{ edition_id: string }>("SELECT edition_id FROM studio_publication_schedules WHERE status IN ('pending', 'failed')");
  return rows.map(({ edition_id }) => edition_id);
}

export async function cancelPublication(client: PoolClient, id: string) {
  await client.query("UPDATE studio_publication_schedules SET status = 'cancelled', finished_at = now() WHERE edition_id = $1 AND status IN ('pending','failed')", [id]);
}

export async function savePublicationSchedule(client: PoolClient, draft: DraftEdition, input: {
  revision: string; locale: "es" | "en"; slug: string; at: string; owner: string;
}) {
  if (Date.parse(input.at) <= Date.now()) throw new StudioError(422, "schedule_in_past");
  if (draft.updatedAt !== input.revision) throw new StudioError(409, "revision_conflict");
  if (draft.routeKey !== `${input.locale}/${input.slug}` || draft.language.toLowerCase() !== input.locale) throw new StudioError(409, "route_mismatch");
  if (!draft.bodyBlocks.length) throw new StudioError(422, "body_required");
  await client.query(`INSERT INTO studio_publication_schedules (edition_id, revision, locale, slug, title, owner_id, scheduled_at, retry_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $7) ON CONFLICT (edition_id) DO UPDATE SET revision = excluded.revision,
    locale = excluded.locale, slug = excluded.slug, title = excluded.title, owner_id = excluded.owner_id,
    scheduled_at = excluded.scheduled_at, retry_at = excluded.retry_at, attempts = 0, status = 'pending', error_code = NULL, finished_at = NULL`,
  [draft.id, input.revision, input.locale, input.slug, draft.title, input.owner, input.at]);
}

type Publisher = {
  get: (id: string) => Promise<DraftEdition | null>;
  mutate: (input: { action: "publish"; id: string; locale: "es" | "en"; slug: string; revision: string }) => Promise<string>;
};

export async function runScheduledPublications(db: Pool, repo: Publisher, ownerId: string) {
  const { rows } = await db.query<{ edition_id: string }>(`SELECT edition_id FROM studio_publication_schedules
    WHERE status = 'pending' AND scheduled_at <= now() AND retry_at <= now() ORDER BY retry_at, edition_id LIMIT 3`);
  const released: string[] = [];
  for (const { edition_id: id } of rows) {
    const didPublish = await transaction(db, async (client) => {
      const { rows: locks } = await client.query<{ acquired: boolean }>("SELECT pg_try_advisory_xact_lock(192334, hashtext($1)) AS acquired", [id]);
      if (!locks[0].acquired) return false;
      const job = (await client.query<Schedule>(`SELECT * FROM studio_publication_schedules
        WHERE edition_id = $1 AND status = 'pending' AND scheduled_at <= now() AND retry_at <= now()`, [id])).rows[0];
      if (!job) return false;
      await client.query("SAVEPOINT publish_attempt");
      try {
        if (job.owner_id !== ownerId) throw new StudioError(403, "owner_required");
        const draft = await repo.get(id);
        if (!draft) throw new StudioError(404, "draft_missing");
        const previous = draft.published[0];
        const confirmed = previous && (previous.updatedAt === job.revision || draft.updatedAt === job.revision) &&
          Date.parse(previous.publishedAt ?? "") >= job.scheduled_at.getTime();
        if (!confirmed) {
          if (draft.updatedAt !== job.revision) throw new StudioError(409, "revision_conflict");
          await assertStudioRevision(client, id, job.revision);
          await repo.mutate({ action: "publish", id, locale: job.locale, slug: job.slug, revision: job.revision });
        }
        await client.query("UPDATE studio_publication_schedules SET status = 'published', error_code = NULL, finished_at = now() WHERE edition_id = $1", [id]);
        return true;
      } catch (error) {
        await client.query("ROLLBACK TO SAVEPOINT publish_attempt");
        const permanent = error instanceof StudioError && ["revision_conflict", "draft_missing", "body_required", "route_mismatch", "owner_required"].includes(error.code);
        const code = error instanceof StudioError ? error.code : "provider_unavailable";
        const final = permanent || job.attempts >= 4;
        await client.query(`UPDATE studio_publication_schedules SET attempts = attempts + 1, status = $2, error_code = $3,
          retry_at = now() + ($4 * interval '5 minutes'), finished_at = CASE WHEN $2 = 'failed' THEN now() ELSE NULL END WHERE edition_id = $1`,
        [id, final ? "failed" : "pending", code, 2 ** job.attempts]);
        return false;
      }
    });
    if (didPublish) released.push(id);
  }
  return released;
}
