import { expect, it, vi } from "vitest";
import { createStudioRepository } from "./repository";

it("loads a complete calendar past 100 publications and stabilizes tied dates", async () => {
  const publishedAt = "2026-12-02T14:00:00Z";
  const nodes = Array.from({ length: 125 }, (_, index) => ({
    id: `edition-${String(index).padStart(3, "0")}`, slug: `article-${index}`,
    language: "es", title: `Artículo ${index}`, updatedAt: publishedAt, publishedAt,
  }));
  const execute = vi.fn(async (query: string, { after }: Record<string, unknown>) => {
    expect(query).toContain("orderBy: id_ASC");
    const offset = typeof after === "string" ? Number(after) : 0;
    return { entries: {
      edges: nodes.slice(offset, offset + 50).map((node) => ({ node })),
      pageInfo: { hasNextPage: offset + 50 < nodes.length, endCursor: String(offset + 50) },
    } };
  });
  const result = await createStudioRepository(execute).calendar("2026-12-01T05:00:00Z", "2027-01-01T05:00:00Z");
  expect(result.map(({ id }) => id)).toEqual(nodes.map(({ id }) => id));
  expect(execute.mock.calls.map(([, { after }]) => after)).toEqual([null, "50", "100"]);
});
