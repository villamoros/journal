import "server-only";

import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";
import { parseArticleSlug, type ArticleListQuery, type ArticleListResult, type ArticleLocale } from "./article-contract";
import { getEditorialArticleDetail, listPublishedArticles, readEditorialSchema, type GraphqlExecutor } from "./article-repository";
import { logPublishedPathFailure, readPublishedPath, rememberPublishedPaths } from "./published-paths";

export type EditorialFeed = { status: "ready"; data: ArticleListResult } | { status: "unavailable" };

const cachedPublic: GraphqlExecutor = (query, variables) => executeHygraphQuery(query, variables, { revalidate: 60 });
const loadSchema = cache(() => readEditorialSchema(cachedPublic));

export async function queryPublishedFeed(input: ArticleListQuery) {
  const executor = input.page === 1 && !input.q && !input.discipline && !input.series ? cachedPublic : executeHygraphQuery;
  const data = await listPublishedArticles(input, executor, await loadSchema());
  after(() => rememberPublishedPaths(input.locale, data.items));
  return data;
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

export const queryPublishedDetail = cache(async (locale: ArticleLocale, slug: string) => {
  const article = await getEditorialArticleDetail(locale, slug, executeHygraphQuery, await loadSchema());
  if (article?.slug === slug) after(() => rememberPublishedPaths(locale, [article]));
  return article;
});

const readPublicArticle = cache(async (locale: ArticleLocale, slug: string) => {
  const article = await getEditorialArticleDetail(locale, slug, cachedPublic, await loadSchema());
  if (article?.slug === slug) after(() => rememberPublishedPaths(locale, [article]));
  return article;
});

export const loadHistoricalArticleSlug = cache(async (locale: ArticleLocale, slug: string) => {
  try {
    if (parseArticleSlug(slug) !== slug) return;
  } catch {
    return;
  }
  try {
    const editionId = await readPublishedPath(locale, slug);
    if (!editionId) return;
    const list = await listPublishedArticles({ locale, page: 1, limit: 2 }, executeHygraphQuery, await loadSchema(), editionId);
    const [current] = list.items;
    if (list.items.length !== 1 || current.editionId !== editionId || current.slug === slug) return;
    const confirmed = await queryPublishedDetail(locale, current.slug);
    if (confirmed?.editionId === editionId && confirmed.slug === current.slug) return current.slug;
  } catch (error) {
    unstable_rethrow(error);
    logPublishedPathFailure("lookup_failed");
  }
});

export const publishedTranslation = cache(async (locale: ArticleLocale, slug: string) => {
  const source = await loadEditorialDetail(locale, slug);
  if (source.status !== "ready" || source.article.noIndex || !source.article.translationSlug) return;
  const other = await loadEditorialDetail(locale === "es" ? "en" : "es", source.article.translationSlug);
  if (other.status === "ready" && !other.article.noIndex &&
      other.article.slug === source.article.translationSlug && other.article.translationSlug === source.article.slug) {
    return other.article.slug;
  }
});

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
    const article = await readPublicArticle(locale, slug);
    return article ? { status: "ready", article } as const : { status: "missing" } as const;
  } catch (error) {
    unstable_rethrow(error);
    logger.warn({ requestId: randomUUID(), operation: "editorial.detail.load", locale, reason: error instanceof Error ? error.name : "unknown" });
    return { status: "unavailable" } as const;
  }
});
