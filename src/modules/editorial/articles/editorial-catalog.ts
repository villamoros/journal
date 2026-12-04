import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import type { ArticleLocale } from "./article-contract";
import type { GraphqlExecutor } from "./article-repository";
import { readConnection } from "@/shared/graphql/read-connection";

export const catalogEntry = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string(),
  order: z.number().nullish(),
  description: z.string().nullish(),
  coverAsset: z.object({ url: z.url({ protocol: /^https$/ }) }).nullish(),
});
export const catalogEntryFields = "id slug name order description coverAsset { url }";
type CatalogResult = { status: "available" | "incompatible" | "unavailable"; entries: z.infer<typeof catalogEntry>[] };

export function editorialOrder<T extends { order?: number | null; id: string }>(left: T, right: T) {
  return (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER) || left.id.localeCompare(right.id);
}

export async function readCatalogSection(locale: ArticleLocale, kind: "disciplines" | "series", execute: GraphqlExecutor): Promise<CatalogResult> {
  const language = locale === "es" ? "es_CO" : "en";
  try {
    const entries = await readConnection(async (after) => {
      const data = await execute(`query EditorialCatalog($after: String) {
        entries: ${kind}Connection(stage: PUBLISHED, locales: [${language}], first: 50, orderBy: id_ASC, after: $after) {
          pageInfo { hasNextPage endCursor } edges { node { ${catalogEntryFields} ${kind === "series" ? "locale" : ""} } }
        }
      }`, { after });
      return z.object({ entries: z.unknown() }).parse(data).entries;
    }, catalogEntry.extend({ locale: z.string().optional() }));
    return { status: "available", entries: entries.filter((item) => kind === "disciplines" || item.locale === language).sort(editorialOrder) };
  } catch (error) {
    unstable_rethrow(error);
    const status = error instanceof z.ZodError || (error instanceof HygraphRequestError && error.category === "schema")
      ? "incompatible" : "unavailable";
    return { status, entries: [] };
  }
}

export const loadCatalogSection = cache((locale: ArticleLocale, kind: "disciplines" | "series") =>
  readCatalogSection(locale, kind, (query, variables) => executeHygraphQuery(query, variables, { revalidate: 60 })));

export const loadEditorialCatalog = cache(async (locale: ArticleLocale) => {
  const [disciplines, series] = await Promise.all([loadCatalogSection(locale, "disciplines"), loadCatalogSection(locale, "series")]);
  return { disciplines: disciplines.entries, series: series.entries };
});
