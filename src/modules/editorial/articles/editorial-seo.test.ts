import { afterEach, expect, it, vi } from "vitest";
import { archiveMetadata, articleSeo } from "./editorial-seo";
import type { ArticleDetail } from "./article-contract";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

const article: ArticleDetail = {
  editionId: "stable-id", slug: "diseno-modular", title: "Diseño </script> modular", excerpt: "Caso técnico",
  cover: { url: "https://assets.example.test/illustration.webp", alt: "Módulos" },
  publishedAt: "2026-11-14T14:00:00Z", updatedAt: "2026-12-02T16:00:00Z",
  readingMinutes: 12, disciplines: [], series: null, resources: [], bodyBlocks: [],
  translationSlug: null, author: { name: "Journal author" },
};

it("uses the configured origin and removes irrelevant archive parameters", () => {
  vi.stubEnv("JOURNAL_SITE_URL", "https://journal.example.test");
  expect(archiveMetadata("en", { page: "2", utm_source: "newsletter" }).alternates)
    .toMatchObject({ canonical: "https://journal.example.test/en/articulos?page=2", languages: undefined });
  expect(archiveMetadata("es", { disciplina: "arquitectura", page: "1" }))
    .toMatchObject({ robots: { index: false }, alternates: { canonical: "https://journal.example.test/es/articulos?discipline=arquitectura" } });
  expect(archiveMetadata("en", {}).alternates).toMatchObject({
    languages: { es: "https://journal.example.test/es/articulos", en: "https://journal.example.test/en/articulos" },
    types: { "application/rss+xml": "https://journal.example.test/en/rss.xml" },
  });
});

it("generates a matching social image and safely serializes public article structured data", () => {
  vi.stubEnv("JOURNAL_SITE_URL", "https://journal.example.test");
  const { metadata, jsonLd } = articleSeo("es", article, "modular-design");
  expect(metadata.alternates?.languages).toEqual({
    es: "https://journal.example.test/es/articulos/diseno-modular", en: "https://journal.example.test/en/articulos/modular-design",
  });
  expect(metadata.openGraph).toMatchObject({ images: [{ url: article.cover?.url }], publishedTime: article.publishedAt });
  expect(jsonLd).not.toContain("<");
  expect(JSON.parse(jsonLd!)).toMatchObject({
    "@type": "BlogPosting", headline: article.title, author: { name: "Journal author" }, image: article.cover?.url,
  });
  expect(articleSeo("es", article).metadata.alternates?.languages).toBeUndefined();
  expect(articleSeo("es", { ...article, noIndex: true }).jsonLd).toBeUndefined();
});
