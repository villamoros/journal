import { describe, expect, it, vi } from "vitest";

import { getPublishedArticle, listPublishedArticles } from "./article-repository";

const article = {
  editionId: "019a8cee-ff8f-7000-8000-000000000001",
  slug: "decisiones-arquitectonicas",
  title: "Decisiones arquitectónicas",
  excerpt: "Una introducción práctica.",
  coverAlt: "Acantilados junto al mar",
  coverAsset: { url: "https://media.graphassets.com/example" },
  readingMinutes: 14,
  publishedAt: "2026-11-15T12:00:00.000Z",
  updatedAt: "2026-11-15T12:00:00.000Z",
  disciplines: [
    { disciplineId: "discipline-1", slug: "arquitectura-de-software", name: "Arquitectura" },
  ],
  series: { seriesId: "series-1", slug: "fundamentos", name: "Fundamentos" },
};

describe("article repository", () => {
  it("maps pagination and provider filters", async () => {
    const execute = vi.fn().mockResolvedValue({
      articleEditions: [article],
      articleEditionsConnection: { aggregate: { count: 25 } },
    });

    const result = await listPublishedArticles(
      {
        locale: "es",
        page: 2,
        limit: 12,
        discipline: "arquitectura-de-software",
      },
      execute,
    );

    expect(execute).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        first: 12,
        skip: 12,
        where: {
          language: "ES",
          disciplines_some: { slug: "arquitectura-de-software" },
        },
      }),
    );
    expect(result.pagination).toEqual({ page: 2, limit: 12, total: 25, totalPages: 3 });
    expect(result.items[0]?.cover?.alt).toBe("Acantilados junto al mar");
  });

  it("resolves the canonical locale route key", async () => {
    const execute = vi.fn().mockResolvedValue({ articleEdition: article });

    const result = await getPublishedArticle(
      "en",
      "architectural-decisions",
      execute,
    );

    expect(execute).toHaveBeenCalledWith(expect.any(String), {
      routeKey: "en/architectural-decisions",
    });
    expect(result?.editionId).toBe(article.editionId);
  });

  it("returns null for an unpublished or missing edition", async () => {
    const execute = vi.fn().mockResolvedValue({ articleEdition: null });
    await expect(getPublishedArticle("es", "ausente", execute)).resolves.toBeNull();
  });
});
