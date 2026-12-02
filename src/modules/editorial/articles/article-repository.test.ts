import { describe, expect, it, vi } from "vitest";

import { getEditorialArticleDetail, getPublishedArticle, listPublishedArticles, type EditorialSchema } from "./article-repository";
import { articleArtwork, catalogArtwork } from "./editorial-artwork";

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

const currentSchema: EditorialSchema = {
  fields: new Set(["readIngMinutes", "discipline", "serie"]),
  languages: ["es"],
  locales: ["es_CO", "en"],
  textSectionReady: false,
  groupEditions: false,
  codeCaption: "title",
};

const bilingualSchema: EditorialSchema = {
  ...currentSchema,
  fields: new Set(["readingMinutes", "disciplines", "serie", "group", "coverAsset", "coverAlt", "resources"]),
  languages: ["es", "en"],
  textSectionReady: true,
  groupEditions: true,
};

describe("article repository", () => {
  it("uses an article's own image with a distinct illustration for each catalog discipline", async () => {
    const figure = { url: "https://media.graphassets.com/figure" };
    const social = { url: "https://media.graphassets.com/social" };
    const schema = { ...bilingualSchema, fields: new Set([...bilingualSchema.fields, "socialAsset", "bodyBlocks"]) };
    const execute = vi.fn().mockResolvedValue({
      articleEditions: [
        { ...article, socialAsset: social, coverFigures: [{ asset: [figure] }] },
        { ...article, coverAsset: null, socialAsset: social, coverFigures: [{ asset: [figure] }] },
        { ...article, coverAsset: null, coverFigures: [{}, { asset: [figure], alt: "Diagrama del artículo" }] },
      ],
      articleEditionsConnection: { aggregate: { count: 3 } },
    });
    const { items } = await listPublishedArticles({ locale: "es", page: 1, limit: 12 }, execute, schema);
    expect(items.map((item) => articleArtwork(item).url)).toEqual([article.coverAsset.url, social.url, figure.url]);
    expect(items[2].cover?.alt).toBe("Diagrama del artículo");
    const subjects = ["software-architecture", "software-engineering", "artificial-intelligence", "product-design",
      "product-management", "technology-strategy", "dev-sec-ops"];
    expect(new Set(subjects.map((slug) => catalogArtwork(slug))).size).toBe(subjects.length);
  });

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

  it("reads the current Hygraph model without querying fields that do not exist", async () => {
    const execute = vi.fn().mockResolvedValue({
      articleEditions: [{ ...article, discipline: article.disciplines[0] }],
      articleEditionsConnection: { aggregate: { count: 1 } },
    });

    await listPublishedArticles({ locale: "es", page: 1, limit: 12, discipline: "software-architecture" }, execute, currentSchema);
    const [query, variables] = execute.mock.calls[0];
    expect(query).toContain("readingMinutes: readIngMinutes");
    expect(query).toContain("locales: [es_CO]");
    expect(query).not.toContain("coverAlt");
    expect(variables.where).toEqual({ language: "es", discipline: { slug: "software-architecture" } });
    execute.mockClear();
    await expect(listPublishedArticles({ locale: "en", page: 1, limit: 12 }, execute, currentSchema)).resolves.toMatchObject({ items: [] });
    expect(execute).not.toHaveBeenCalled();
  });

  it("resolves the published alternate slug and ignores a missing translation", async () => {
    const raw = { ...article, language: "es", bodyBlocks: [{ id: "b1", __typename: "TextSection", heading: "Introducción" }] };
    const execute = vi.fn().mockResolvedValueOnce({
      articleEdition: { ...raw, group: { editions: [{ slug: "architectural-decisions", language: "en" }] } },
    }).mockResolvedValueOnce({ articleEdition: { ...raw, group: { editions: [] } } });
    const result = await getEditorialArticleDetail("es", raw.slug, execute, bilingualSchema);
    expect(result).toMatchObject({ translationSlug: "architectural-decisions", bodyBlocks: [{ heading: "Introducción" }] });
    expect(execute.mock.calls[0][0]).toContain("stage: PUBLISHED");
    expect(execute.mock.calls[0][0]).toContain("where: { language: en }");
    await expect(getEditorialArticleDetail("es", raw.slug, execute, bilingualSchema)).resolves.toMatchObject({ translationSlug: null });
  });

  it("requests drafts only for the preview call and rejects mismatched locales", async () => {
    const execute = vi.fn().mockResolvedValue({ articleEdition: { ...article, language: "es" } });
    await expect(getEditorialArticleDetail("en", article.slug, execute, bilingualSchema)).resolves.toBeNull();
    await expect(getEditorialArticleDetail("es", article.slug, execute, bilingualSchema, "DRAFT")).resolves.toMatchObject({ translationSlug: null });
    expect(execute.mock.calls[0][0]).toContain("stage: PUBLISHED");
    expect(execute.mock.calls[1][0]).toContain("stage: DRAFT");
    expect(execute.mock.calls[1][0]).not.toContain("group {");
  });
});
