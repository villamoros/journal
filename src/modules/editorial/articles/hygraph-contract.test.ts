import nextEnv from "@next/env";
import { expect, it, vi } from "vitest";

import { createStudioRepository } from "@/modules/studio/repository";
import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { getEditorialArticleDetail, listPublishedArticles, readEditorialSchema } from "./article-repository";
import { readCatalogSection } from "./editorial-catalog";

vi.mock("server-only", () => ({}));

it.skipIf(process.env.VITEST_LIVE_HYGRAPH !== "1")("checks the bilingual Hygraph contract with read-only requests", async () => {
  nextEnv.loadEnvConfig(process.cwd(), true);
  const options = process.env.HYGRAPH_PREVIEW_API_TOKEN?.trim() ? { preview: true } : { studio: true };
  const execute = (query: string, variables: Record<string, unknown>) => executeHygraphQuery(query, variables, options);
  const schema = await readEditorialSchema(execute);
  expect(schema.languages.map((language) => language.toLowerCase())).toEqual(expect.arrayContaining(["es", "en"]));
  expect(schema.textSectionReady).toBe(true);
  expect(schema.codeLanguage).toBe(true);
  expect(schema.fields.has("bodyBlocks")).toBe(true);
  expect(schema.fields.has("series") || schema.fields.has("serie")).toBe(true);
  expect(schema.fields.has("disciplines") || schema.fields.has("discipline")).toBe(true);

  const studio = createStudioRepository(execute);
  const drafts = await studio.list({ stage: "DRAFT", page: 1, search: "" });
  const images = await studio.images("");
  const library = await studio.library();
  expect(library).toMatchObject({ series: expect.any(Array), chapters: expect.any(Array), entries: expect.any(Array) });
  expect(await studio.calendarDrafts("2026-12-01T05:00:00.000Z", "2027-01-01T05:00:00.000Z")).toEqual(expect.any(Array));
  for (const locale of ["es", "en"] as const) {
    for (const kind of ["series", "disciplines"] as const) {
      const catalog = await readCatalogSection(locale, kind, execute);
      expect(catalog.status, `${kind} / ${locale}`).toBe("available");
    }
    const article = drafts.entries.find(({ language }) => language.toLowerCase() === locale);
    const draft = await getEditorialArticleDetail(locale, article?.slug ?? "journal-contract-absent", execute, schema, "DRAFT");
    if (article) {
      expect(draft?.editionId).toBeTypeOf("string");
      expect((await studio.get(article.id, true))?.id).toBe(article.id);
    }
    const published = await listPublishedArticles({ locale, page: 1, limit: 1, sort: "recent" }, execute, schema);
    console.info({ locale, draftSample: Boolean(draft), publishedSamples: published.items.length });
  }
  console.info({ availableAssets: images.length });
}, 60_000);
