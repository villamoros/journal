import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import { readCatalogSection } from "./editorial-catalog";

it("keeps a valid catalog section available when another has a schema or provider problem", async () => {
  const execute = vi.fn(async (query: string) => {
    if (query.includes("entries: series")) throw new HygraphRequestError("Unknown field", "schema");
    if (query.includes("[en]")) throw new HygraphRequestError("Unavailable", "timeout");
    expect(query).toContain("[es_CO]");
    return { entries: [] };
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
