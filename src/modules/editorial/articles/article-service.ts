import "server-only";

import { randomUUID } from "node:crypto";
import { cache } from "react";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";
import type { ArticleLocale, ArticleSummary } from "./article-contract";
import { listPublishedArticles } from "./article-repository";

export type EditorialFeed = { items: ArticleSummary[]; source: "hygraph" | "demo"; unavailableReason?: string };

export const loadEditorialFeed = cache(async (locale: ArticleLocale, limit = 12): Promise<EditorialFeed> => {
  try {
    const result = await listPublishedArticles({ locale, page: 1, limit }, executeHygraphQuery);
    return { items: result.items, source: "hygraph" };
  } catch (error) {
    logger.warn({ requestId: randomUUID(), operation: "editorial.feed.load", locale, reason: error instanceof Error ? error.name : "unknown" });
    return { items: [], source: "demo", unavailableReason: "schema_or_content_unavailable" };
  }
});
