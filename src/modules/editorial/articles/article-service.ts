import "server-only";

import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";
import { parseArticleSlug, type ArticleListQuery, type ArticleListResult, type ArticleLocale } from "./article-contract";
import { getEditorialArticleDetail, listPublishedArticles, readEditorialSchema } from "./article-repository";

export type EditorialFeed = { status: "ready"; data: ArticleListResult } | { status: "unavailable" };

const loadSchema = cache(() => readEditorialSchema((query, variables) => executeHygraphQuery(query, variables, { revalidate: 60 })));

export async function queryPublishedFeed(input: ArticleListQuery) {
  return listPublishedArticles(input, executeHygraphQuery, await loadSchema());
}

export const loadEditorialFeed = cache(async (locale: ArticleLocale, limit = 12): Promise<EditorialFeed> =>
  loadEditorialArchive({ locale, page: 1, limit, sort: "recent" }));

export async function loadEditorialArchive(input: ArticleListQuery): Promise<EditorialFeed> {
  try {
    return { status: "ready", data: await queryPublishedFeed(input) };
  } catch (error) {
    unstable_rethrow(error);
    logger.warn({ requestId: randomUUID(), operation: "editorial.feed.load", locale: input.locale, reason: error instanceof Error ? error.name : "unknown" });
    return { status: "unavailable" };
  }
}

export const queryPublishedDetail = cache(async (locale: ArticleLocale, slug: string) =>
  getEditorialArticleDetail(locale, slug, executeHygraphQuery, await loadSchema()));

export async function queryDraftDetail(locale: ArticleLocale, slug: string) {
  const options = process.env.HYGRAPH_PREVIEW_API_TOKEN?.trim() ? { preview: true }
    : process.env.HYGRAPH_STUDIO_API_TOKEN?.trim() ? { studio: true } : { preview: true };
  const execute = (query: string, variables: Record<string, unknown>) => executeHygraphQuery(query, variables, options);
  return getEditorialArticleDetail(locale, slug, execute, await readEditorialSchema(execute), "DRAFT");
}

export const loadEditorialDetail = cache(async (locale: ArticleLocale, slug: string) => {
  try {
    if (parseArticleSlug(slug) !== slug) return { status: "missing" } as const;
  } catch {
    return { status: "missing" } as const;
  }
  try {
    const article = await queryPublishedDetail(locale, slug);
    return article ? { status: "ready", article } as const : { status: "missing" } as const;
  } catch (error) {
    unstable_rethrow(error);
    logger.warn({ requestId: randomUUID(), operation: "editorial.detail.load", locale, reason: error instanceof Error ? error.name : "unknown" });
    return { status: "unavailable" } as const;
  }
});
