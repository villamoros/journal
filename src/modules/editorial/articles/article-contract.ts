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
});

export type ArticleLocale = z.infer<typeof articleLocaleSchema>;
export type ArticleListQuery = z.infer<typeof articleListQuerySchema>;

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
  disciplines: ArticleTaxonomy[];
  series: ArticleTaxonomy | null;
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
  });
}

export function parseArticleSlug(value: string): string {
  return slugSchema.parse(value);
}
