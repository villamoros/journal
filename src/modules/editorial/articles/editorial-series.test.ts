import { expect, it, vi } from "vitest";
import { readEditorialSeries } from "./editorial-series";
import type { GraphqlExecutor } from "./article-repository";

vi.mock("server-only", () => ({}));

const base = { id: "serie-1", locale: "en", slug: "modular-architecture", name: "Modular Architecture", order: 1 };
const editions = [
  { id: "c", language: "en", routeKey: "en/second-part", slug: "second-part", title: "Boundaries", seriesPosition: 0, seriesChapter: { id: "later" } },
  { id: "a", language: "en", routeKey: "en/introduction", slug: "introduction", title: "Introduction", seriesPosition: 2, seriesChapter: { id: "first" } },
  { id: "b", language: "en", routeKey: "en/first-part", slug: "first-part", title: "Module contracts", seriesPosition: 3, seriesChapter: { id: "first" } },
  { id: "untied", language: "en", routeKey: "en/supplement", slug: "supplement", title: "Supplement" },
  { id: "wrong-lang", language: "es", routeKey: "es/otro", slug: "otro", title: "Otro" },
];

it("walks the English reading order by volume, part, chapter and position; keeps supplemental editions", async () => {
  const execute: GraphqlExecutor = async (query, variables) => {
    expect(query).toContain("stage: PUBLISHED");
    if (query.includes("PublicSerie")) return { serie: base };
    if (query.includes("seriesVolumesConnection")) return connection([
      { id: "v2", title: "Volume II", order: 2 }, { id: "v1", title: "Volume I", order: 1 },
    ]);
    if (query.includes("seriesPartsConnection")) return connection([
      { id: "p1", title: "Foundations", seriesVolume: { id: "v1" } },
      { id: "p2", title: "Design", seriesVolume: { id: "v2" } },
    ]);
    if (query.includes("seriesChaptersConnection")) return connection([
      { id: "later", slug: "later", title: "Design", order: 1, seriesPart: { id: "p2" } },
      { id: "first", slug: "first", title: "Foundations", order: 2, seriesPart: { id: "p1" } },
    ]);
    expect(variables.where).toMatchObject({ language: "en" });
    return connection(editions);
  };
  const result = await readEditorialSeries("en", base.slug, execute);
  expect(result?.chapters.map(({ id, volume }) => [id, volume?.title])).toEqual([["first", "Volume I"], ["later", "Volume II"]]);
  expect(result?.readingOrder.map(({ slug }) => slug)).toEqual(["introduction", "first-part", "second-part", "supplement"]);
  expect(result?.translationSlug).toBeUndefined();
  expect(await readEditorialSeries("es", base.slug, execute)).toBeNull();
});

function connection(nodes: object[]) {
  return { entries: { pageInfo: { hasNextPage: false, endCursor: null }, edges: nodes.map((node) => ({ node })) } };
}
