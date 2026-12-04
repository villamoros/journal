import "server-only";

import { randomUUID } from "node:crypto";
import { postgres } from "@/shared/db/postgres";
import { logger } from "@/shared/observability/logger";
import type { ArticleLocale, ArticleSummary } from "./article-contract";

let lastStorageWarning = 0;

export function logPublishedPathFailure(reason: "write_failed" | "lookup_failed") {
  if (Date.now() - lastStorageWarning < 60_000) return;
  lastStorageWarning = Date.now();
  logger.warn({ requestId: randomUUID(), operation: "editorial.paths", reason });
}

export async function rememberPublishedPaths(locale: ArticleLocale, articles: Pick<ArticleSummary, "slug" | "editionId">[]) {
  if (!process.env.DATABASE_URL?.trim() || articles.length === 0) return;
  const paths = articles.map(({ slug, editionId }) => ({ slug, edition_id: editionId }));
  try {
    await postgres().query(`
      INSERT INTO editorial_article_paths (locale, slug, edition_id)
      SELECT $1, slug, edition_id FROM jsonb_to_recordset($2::jsonb) AS paths(slug text, edition_id text)
      ON CONFLICT (locale, slug) DO NOTHING
    `, [locale, JSON.stringify(paths)]);
  } catch {
    logPublishedPathFailure("write_failed");
  }
}

export async function readPublishedPath(locale: ArticleLocale, slug: string) {
  if (!process.env.DATABASE_URL?.trim()) return;
  const { rows } = await postgres().query<{ edition_id: string }>(
    "SELECT edition_id FROM editorial_article_paths WHERE locale = $1 AND slug = $2", [locale, slug],
  );
  return rows[0]?.edition_id;
}
