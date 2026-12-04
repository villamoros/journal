import { z } from "zod";

export async function readConnection<T extends { id: string }>(
  page: (after: string | null) => Promise<unknown>, node: z.ZodType<T>,
): Promise<T[]> {
  const schema = z.object({
    pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullish() }),
    edges: z.array(z.object({ node })),
  });
  let after: string | null = null;
  const cursorHistory = new Set<string>();
  const entries = new Map<string, T>();
  for (let index = 0; index < 200; index++) {
    const { pageInfo, edges } = schema.parse(await page(after));
    for (const { node: item } of edges) {
      if (entries.has(item.id)) throw new Error("Repeated entry in paginated collection");
      entries.set(item.id, item);
    }
    if (!pageInfo.hasNextPage) return [...entries.values()];
    if (!edges.length || !pageInfo.endCursor || cursorHistory.has(pageInfo.endCursor)) {
      throw new Error("Missing or repeated pagination cursor");
    }
    after = pageInfo.endCursor;
    cursorHistory.add(after);
  }
  throw new Error("Paginated collection exceeded the supported read budget");
}
