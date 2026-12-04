import { expect, it } from "vitest";
import type { GraphqlExecutor } from "@/modules/editorial/articles/article-repository";
import { createStudioRepository } from "./repository";

it("loads chapter contents beyond Hygraph's first page and preserves reading order", async () => {
  const edition = (index: number) => ({ id: `edition-${index}`, slug: `item-${index}`, language: "es", title: `Item ${index}`,
    updatedAt: "2026-12-04T12:00:00.000Z", seriesChapter: { id: "chapter-a" }, order: 62 - index });
  const queries = new Map<string, object[]>([
    ["seriesConnection", [{ id: "serie-a", name: "Software" }]],
    ["seriesVolumesConnection", [{ id: "volume-a", title: "Volume", serie: { id: "serie-a" } }]],
    ["seriesPartsConnection", [{ id: "part-a", title: "Part", seriesVolume: { id: "volume-a" } }]],
    ["seriesChaptersConnection", [{ id: "chapter-a", title: "Chapter", seriesPart: { id: "part-a" } }]],
    ["articleEditionsConnection", Array.from({ length: 62 }, (_, index) => edition(index + 1))],
  ]);
  const execute: GraphqlExecutor = async (query, { after }) => {
    expect(query).toContain("stage: PUBLISHED, orderBy: id_ASC");
    const entries = queries.get(query.match(/records: (\w+)/)?.[1] ?? "");
    if (!entries) throw new Error("Unrecognized collection");
    const start = after === "second" ? 50 : 0;
    expect(after).toBe(start ? "second" : null);
    return { records: { pageInfo: { hasNextPage: start + 50 < entries.length, endCursor: "second" },
      edges: entries.slice(start, start + 50).map((node) => ({ node })) } };
  };
  const { chapters, entries } = await createStudioRepository(execute).library();
  expect(entries.map(({ id }) => id)).toEqual(Array.from({ length: 62 }, (_, index) => `edition-${62 - index}`));
  expect(entries.every((entry) => entry.seriesChapter?.id === chapters[0].id)).toBe(true);
});
