import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import { readCatalogSection } from "./editorial-catalog";

it("keeps a valid catalog section available when another has a schema or provider problem", async () => {
  const execute = vi.fn(async (query: string) => {
    if (query.includes("entries: series")) throw new HygraphRequestError("Unknown field", "schema");
    if (query.includes("[en]")) throw new HygraphRequestError("Unavailable", "timeout");
    expect(query).toContain("[es_CO]");
    return { entries: { pageInfo: { hasNextPage: false }, edges: [] } };
  });
  const [disciplines, series, english] = await Promise.all([
    readCatalogSection("es", "disciplines", execute),
    readCatalogSection("es", "series", execute),
    readCatalogSection("en", "disciplines", execute),
  ]);
  expect(disciplines).toEqual({ status: "available", entries: [] });
  expect(series.status).toBe("incompatible");
  expect(english.status).toBe("unavailable");
});

it("collects more than 50 entries and sorts equal positions by stable ID", async () => {
  const rows = Array.from({ length: 61 }, (_, index) => ({ id: `entry-${String(index).padStart(2, "0")}`,
    slug: `disciplina-${index}`, name: `Disciplina ${index}`, order: index % 3 }));
  const execute = vi.fn(async (_query: string, variables: Record<string, unknown>) => {
    const rest = variables.after === "cursor50";
    return { entries: { pageInfo: { hasNextPage: !rest, endCursor: rest ? "cursor61" : "cursor50" },
      edges: (rest ? rows.slice(50) : rows.slice(0, 50)).map((node) => ({ node })) } };
  });
  const catalog = await readCatalogSection("es", "disciplines", execute);
  expect(catalog.status).toBe("available");
  expect(catalog.entries).toHaveLength(61);
  expect(catalog.entries.slice(0, 2).map(({ id }) => id)).toEqual(["entry-00", "entry-03"]);
  expect(execute.mock.calls.map(([, { after }]) => after)).toEqual([null, "cursor50"]);
});

it("reports an unavailable catalogue if a cursor cannot progress", async () => {
  const fetch = vi.fn(async () => ({ entries: { pageInfo: { hasNextPage: true, endCursor: "repeat" },
    edges: [{ node: { id: "one", slug: "disciplina", name: "Disciplina" } }] } }));
  expect(await readCatalogSection("es", "disciplines", fetch)).toEqual({ status: "unavailable", entries: [] });
});
