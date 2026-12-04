import { loadEditorialArchive } from "@/modules/editorial/articles/article-service";
import { articlePath } from "@/modules/editorial/articles/editorial-seo";
import { seriesPath } from "@/modules/editorial/articles/editorial-series";
import { loadCatalogSection } from "@/modules/editorial/articles/editorial-catalog";
import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { legalPaths } from "@/modules/privacy/contracts";
import { journalSiteUrl } from "@/shared/config/site-url";
import { xml, xmlUnavailable } from "@/shared/http/xml";

const locales = ["es", "en"] as const;
const catalogPaths = ["", "/articulos", "/disciplinas", "/series", "/comunidad"];

async function articleEntries(locale: ArticleLocale, origin: URL) {
  const seen = new Set<string>();
  const entries = [];
  let expectedTotal: number | undefined;
  for (let page = 1; page <= 10_000; page++) {
    const feed = await loadEditorialArchive({ locale, page, limit: 24 });
    if (feed.status !== "ready") return;
    const { items, pagination } = feed.data;
    expectedTotal ??= pagination.total;
    if (pagination.total !== expectedTotal || items.length !== Math.min(24, Math.max(0, expectedTotal - (page - 1) * 24))) return;
    for (const article of items) {
      if (seen.has(article.editionId)) return;
      seen.add(article.editionId);
      if (!article.noIndex) entries.push(
        `<url><loc>${xml(new URL(articlePath(locale, article.slug), origin).href)}</loc><lastmod>${xml(article.updatedAt)}</lastmod></url>`);
    }
    if (page >= pagination.totalPages) return entries;
  }
}

export async function GET() {
  const origin = journalSiteUrl();
  if (!origin) return xmlUnavailable();
  const [articles, series] = await Promise.all([
    Promise.all(locales.map((locale) => articleEntries(locale, origin))),
    Promise.all(locales.map((locale) => loadCatalogSection(locale, "series"))),
  ]);
  if (articles.some((entries) => !entries) || series.some((catalog) => catalog.status !== "available")) return xmlUnavailable();
  const staticUrls = locales.flatMap((locale, index) => [
    ...catalogPaths.map((path) => `/${locale}${path}`), ...Object.values(legalPaths[locale]),
    ...series[index].entries.map(({ slug }) => seriesPath(locale, slug)),
  ]).map((path) => `<url><loc>${xml(new URL(path, origin).href)}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${staticUrls.join("")}${articles.flat().join("")}</urlset>`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-cache" },
  });
}
