import type { MetadataRoute } from "next";
import { connection } from "next/server";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialArchive } from "@/modules/editorial/articles/article-service";
import { journalSiteUrl } from "@/shared/config/site-url";
import { legalPaths } from "@/modules/privacy/contracts";

const locales = ["es", "en"] as const;
const catalogPaths = ["", "/articulos", "/disciplinas", "/series"];

async function articleUrls(locale: ArticleLocale, origin: URL): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  for (let page = 1; ; page++) {
    const feed = await loadEditorialArchive({ locale, page, limit: 24 });
    if (feed.status !== "ready") return entries;
    for (const article of feed.data.items) {
      if (article.noIndex) continue;
      entries.push({
        url: new URL(`/${locale}/articulos/${article.slug}`, origin).href,
        lastModified: article.updatedAt,
      });
    }
    if (page >= feed.data.pagination.totalPages || feed.data.items.length === 0) return entries;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = journalSiteUrl();
  if (!origin) return [];
  const articles = await Promise.all(locales.map((locale) => articleUrls(locale, origin)));
  return [
    ...locales.flatMap((locale) => catalogPaths.map((path) => ({ url: new URL(`/${locale}${path}`, origin).href }))),
    ...locales.flatMap((locale) => Object.values(legalPaths[locale]).map((path) => ({ url: new URL(path, origin).href }))),
    ...articles.flat(),
  ];
}
