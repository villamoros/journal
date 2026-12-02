import "server-only";

import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";

import { isEditorialRevisionCurrent } from "@/modules/editorial/articles/article-revision";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import { StudioError } from "./contracts";

type Import = { operationId: string; id: string; revision: string; markdown: string };

export async function claimImport(db: Pool, input: Import) {
  const fingerprint = createHash("sha256").update(input.markdown).digest("hex");
  const key = [input.operationId, input.id, input.revision, fingerprint];
  const claim = await db.query(`INSERT INTO studio_import_operations (operation_id, edition_id, base_revision, fingerprint)
    VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`, key);
  if (claim.rowCount === 1) return null;
  const { rows } = await db.query<{ same_operation: boolean; matches: boolean; resulting_revision: string | null }>(`
    SELECT operation_id = $1 AS same_operation, edition_id = $2 AND base_revision = $3 AND fingerprint = $4 AS matches, resulting_revision
    FROM studio_import_operations
    WHERE operation_id = $1 OR (edition_id = $2 AND base_revision = $3)
    ORDER BY (operation_id = $1) DESC LIMIT 1`, key);
  if (rows[0]?.same_operation && !rows[0].matches) throw new StudioError(409, "import_operation_mismatch");
  if (!rows[0]?.resulting_revision) throw new StudioError(409, "import_confirmation_pending");
  if (!rows[0].matches) throw new StudioError(409, "revision_conflict");
  return rows[0].resulting_revision;
}

export async function assertStudioRevision(client: PoolClient, id: string, revision: string, operationId?: string) {
  const latest = await client.query<{ revision: string }>(
    "SELECT revision FROM studio_edition_write_revisions WHERE edition_id = $1", [id]);
  if (latest.rows[0] && !isEditorialRevisionCurrent(revision, latest.rows[0].revision)) {
    throw new StudioError(409, "revision_conflict");
  }
  const { rows } = await client.query<{ completed: boolean }>(`
    SELECT resulting_revision IS NOT NULL AS completed FROM studio_import_operations
    WHERE edition_id = $1 AND base_revision = $2 AND operation_id IS DISTINCT FROM $3::uuid
    ORDER BY (resulting_revision IS NOT NULL) DESC LIMIT 1`, [id, revision, operationId ?? null]);
  if (rows[0]?.completed) throw new StudioError(409, "revision_conflict");
  if (rows.length) throw new StudioError(409, "import_confirmation_pending");
}

export async function recordStudioRevision(client: PoolClient, id: string, revision: string) {
  await client.query(`INSERT INTO studio_edition_write_revisions (edition_id, revision) VALUES ($1, $2)
    ON CONFLICT (edition_id) DO UPDATE SET revision = EXCLUDED.revision`, [id, revision]);
}

export async function finishImport(client: PoolClient, operationId: string, revision: string) {
  await client.query("UPDATE studio_import_operations SET resulting_revision = $2 WHERE operation_id = $1", [operationId, revision]);
}

export async function releaseRejectedImport(db: Pool, operationId: string, error: unknown) {
  const rejected = error instanceof HygraphRequestError && ["permission", "schema", "validation", "request_limit"].includes(error.category);
  const safe = error instanceof StudioError && [
    "draft_missing", "revision_conflict", "section_limit", "markdown_empty", "markdown_section_limit", "markdown_block_limit",
    "image_unavailable", "markdown_import_rolled_back",
  ].includes(error.code);
  if (rejected || safe) {
    await db.query("DELETE FROM studio_import_operations WHERE operation_id = $1 AND resulting_revision IS NULL", [operationId]);
  }
}
