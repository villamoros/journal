import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import type { ArticleLocale } from "./article-contract";
import type { GraphqlExecutor } from "./article-repository";

const entry = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string(),
  description: z.string().nullish(),
  coverAsset: z.object({ url: z.url({ protocol: /^https$/ }) }).nullish(),
});

export async function readCatalogSection(locale: ArticleLocale, kind: "disciplines" | "series", execute: GraphqlExecutor) {
  const language = locale === "es" ? "es_CO" : "en";
  try {
    const data = z.object({ entries: z.array(entry) }).parse(await execute(`query EditorialCatalog {
      entries: ${kind}(stage: PUBLISHED, locales: [${language}], first: 50, orderBy: order_ASC) {
        slug name description coverAsset { url }
      }
    }`, {}));
    return { status: "available", entries: data.entries } as const;
  } catch (error) {
    unstable_rethrow(error);
    const status = error instanceof z.ZodError || (error instanceof HygraphRequestError && error.category === "schema")
      ? "incompatible" : "unavailable";
    return { status, entries: [] } as const;
  }
}

export const loadCatalogSection = cache((locale: ArticleLocale, kind: "disciplines" | "series") =>
  readCatalogSection(locale, kind, (query, variables) => executeHygraphQuery(query, variables, { revalidate: 60 })));

export const loadEditorialCatalog = cache(async (locale: ArticleLocale) => {
  const [disciplines, series] = await Promise.all([loadCatalogSection(locale, "disciplines"), loadCatalogSection(locale, "series")]);
  return { disciplines: disciplines.entries, series: series.entries };
});
