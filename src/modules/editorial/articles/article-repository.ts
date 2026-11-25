import { z } from "zod";

import type {
  ArticleListQuery,
  ArticleListResult,
  ArticleLocale,
  ArticleSummary,
} from "./article-contract";

export type GraphqlExecutor = (
  query: string,
  variables: Record<string, unknown>,
) => Promise<unknown>;

const taxonomySchema = z.object({
  disciplineId: z.string().min(1).optional(),
  seriesId: z.string().min(1).optional(),
  slug: z.string().min(1),
  name: z.string().min(1),
});

const articleSummarySchema = z.object({
  editionId: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().nullable().optional(),
  coverAlt: z.string().nullable().optional(),
  coverAsset: z.object({ url: z.url() }).nullable().optional(),
  readingMinutes: z.number().int().positive().nullable().optional(),
  publishedAt: z.string().nullable().optional(),
  updatedAt: z.string().min(1),
  disciplines: z.array(taxonomySchema).default([]),
  series: taxonomySchema.nullable().optional(),
});

const articleListResponseSchema = z.object({
  articleEditions: z.array(articleSummarySchema),
  articleEditionsConnection: z.object({
    aggregate: z.object({ count: z.number().int().nonnegative() }),
  }),
});

const articleDetailResponseSchema = z.object({
  articleEdition: articleSummarySchema.nullable(),
});

const ARTICLE_SUMMARY_FIELDS = `
  editionId
  slug
  title
  excerpt
  coverAlt
  coverAsset { url }
  readingMinutes
  publishedAt
  updatedAt
  disciplines { disciplineId slug name }
  series { seriesId slug name }
`;

export const LIST_PUBLISHED_ARTICLES_QUERY = `
  query PublishedArticles(
    $first: Int!
    $skip: Int!
    $where: ArticleEditionWhereInput!
  ) {
    articleEditions(
      first: $first
      skip: $skip
      where: $where
      orderBy: publishedAt_DESC
      stage: PUBLISHED
    ) { ${ARTICLE_SUMMARY_FIELDS} }
    articleEditionsConnection(where: $where, stage: PUBLISHED) {
      aggregate { count }
    }
  }
`;

export const GET_PUBLISHED_ARTICLE_QUERY = `
  query PublishedArticle($routeKey: String!) {
    articleEdition(where: { routeKey: $routeKey }, stage: PUBLISHED) {
      ${ARTICLE_SUMMARY_FIELDS}
    }
  }
`;

function toProviderLocale(locale: ArticleLocale): "ES" | "EN" {
  return locale === "es" ? "ES" : "EN";
}

function mapSummary(raw: z.infer<typeof articleSummarySchema>): ArticleSummary {
  return {
    editionId: raw.editionId,
    slug: raw.slug,
    title: raw.title,
    excerpt: raw.excerpt ?? null,
    cover: raw.coverAsset
      ? { url: raw.coverAsset.url, alt: raw.coverAlt ?? raw.title }
      : null,
    readingMinutes: raw.readingMinutes ?? null,
    publishedAt: raw.publishedAt ?? null,
    updatedAt: raw.updatedAt,
    disciplines: raw.disciplines.map((item) => ({
      id: item.disciplineId ?? item.slug,
      slug: item.slug,
      name: item.name,
    })),
    series: raw.series
      ? {
          id: raw.series.seriesId ?? raw.series.slug,
          slug: raw.series.slug,
          name: raw.series.name,
        }
      : null,
  };
}

export async function listPublishedArticles(
  input: ArticleListQuery,
  execute: GraphqlExecutor,
): Promise<ArticleListResult> {
  const where: Record<string, unknown> = { language: toProviderLocale(input.locale) };
  if (input.discipline) {
    where.disciplines_some = { slug: input.discipline };
  }
  if (input.series) {
    where.series = { slug: input.series };
  }

  const raw = await execute(LIST_PUBLISHED_ARTICLES_QUERY, {
    first: input.limit,
    skip: (input.page - 1) * input.limit,
    where,
  });
  const response = articleListResponseSchema.parse(raw);
  const total = response.articleEditionsConnection.aggregate.count;

  return {
    items: response.articleEditions.map(mapSummary),
    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
    },
  };
}

export async function getPublishedArticle(
  locale: ArticleLocale,
  slug: string,
  execute: GraphqlExecutor,
): Promise<ArticleSummary | null> {
  const raw = await execute(GET_PUBLISHED_ARTICLE_QUERY, {
    routeKey: `${locale}/${slug}`,
  });
  const response = articleDetailResponseSchema.parse(raw);
  return response.articleEdition ? mapSummary(response.articleEdition) : null;
}
