import { z } from "zod";

export const articleLocaleSchema = z.enum(["es", "en"]);

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const articleListQuerySchema = z.object({
  locale: articleLocaleSchema.default("es"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
  discipline: slugSchema.optional(),
  series: slugSchema.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["recent", "short"]).optional(),
  time: z.enum(["short", "long"]).optional(),
  type: z.enum(["article", "essay", "guide", "caseStudy"]).optional(),
});

export type ArticleLocale = z.infer<typeof articleLocaleSchema>;
export type ArticleListQuery = z.infer<typeof articleListQuerySchema>;
export type ArchiveParams = Record<string, string | string[] | undefined>;

export function parseArchiveFilters(locale: ArticleLocale, params: ArchiveParams): ArticleListQuery {
  const parsed = articleListQuerySchema.safeParse({
    ...params, locale, limit: 12, discipline: params.discipline || params.disciplina || undefined,
    series: params.series || undefined, type: params.type || undefined, time: params.time || undefined,
  });
  return parsed.data ?? { locale, page: 1, limit: 12, sort: "recent" };
}

export type ArticleTaxonomy = {
  id: string;
  slug: string;
  name: string;
};

export type ArticleSummary = {
  editionId: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover: { url: string; alt: string } | null;
  readingMinutes: number | null;
  publishedAt: string | null;
  updatedAt: string;
  noIndex?: boolean;
  disciplines: ArticleTaxonomy[];
  series: ArticleTaxonomy | null;
};

export type ArticleDetail = ArticleSummary & {
  dek?: string | null;
  summary?: { raw: unknown } | null;
  author?: { name: string } | null;
  bodyBlocks: EditorialBlock[];
  resources: { id: string; label: string; asset: { url: string } | null }[];
  translationSlug: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  noIndex?: boolean | null;
};

export type EditorialBlock = {
  __typename: string;
  id: string;
  language?: string | null;
  anchorId?: string | null;
  heading?: string | null;
  headingLevel?: number | null;
  content?: { raw: unknown } | null;
  asset?: { url: string } | null;
  alt?: string | null;
  caption?: string | null;
  title?: string | null;
  code?: string | null;
  quote?: string | null;
  attribution?: string | null;
  data?: unknown;
  accessibleSummary?: string | null;
};

export type ArticleListResult = {
  items: ArticleSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export function parseArticleListQuery(searchParams: URLSearchParams): ArticleListQuery {
  return articleListQuerySchema.parse({
    locale: searchParams.get("locale") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    discipline: searchParams.get("discipline") ?? undefined,
    series: searchParams.get("series") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    sort: searchParams.get("sort") || undefined,
    time: searchParams.get("time") || undefined,
    type: searchParams.get("type") || undefined,
  });
}

export function parseArticleSlug(value: string): string {
  return slugSchema.parse(value);
}
