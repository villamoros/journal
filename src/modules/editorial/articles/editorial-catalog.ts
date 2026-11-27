import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { executeHygraphQuery } from "@/shared/graphql/hygraph";
import type { ArticleLocale } from "./article-contract";

const entry = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string(),
  description: z.string().nullish(),
  coverAsset: z.object({ url: z.url({ protocol: /^https$/ }) }).nullish(),
});

export const loadEditorialCatalog = cache(async (locale: ArticleLocale) => {
  const language = locale === "es" ? "es_CO" : "en";
  try {
    return z.object({ disciplines: z.array(entry), series: z.array(entry) }).parse(await executeHygraphQuery(`{
      disciplines(stage: PUBLISHED, locales: [${language}], first: 50, orderBy: order_ASC) { slug name description coverAsset { url } }
      series(stage: PUBLISHED, locales: [${language}], first: 50, orderBy: order_ASC) { slug name description coverAsset { url } }
    }`, {}));
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
});
