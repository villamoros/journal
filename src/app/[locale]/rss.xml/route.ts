import { articleLocaleSchema } from "@/modules/editorial/articles/article-contract";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";
import { journalSiteUrl } from "@/shared/config/site-url";
import { xml, xmlUnavailable } from "@/shared/http/xml";

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = articleLocaleSchema.safeParse((await params).locale);
  if (!locale.success) return new Response(null, { status: 404 });
  const origin = journalSiteUrl();
  if (!origin) return xmlUnavailable();
  const feed = await loadEditorialFeed(locale.data, 24);
  if (feed.status !== "ready") return xmlUnavailable();
  const archive = new URL(`/${locale.data}/articulos`, origin).href;
  const feedUrl = new URL(`/${locale.data}/rss.xml`, origin).href;
  const items = feed.data.items.filter((article) => !article.noIndex).map((article) => {
    const link = `${archive}/${article.slug}`;
    const date = article.publishedAt ? `<pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>` : "";
    return `<item><title>${xml(article.title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(article.editionId)}</guid><description>${xml(article.excerpt ?? "")}</description>${date}</item>`;
  });
  const description = locale.data === "es" ? "Artículos de Villamoros Journal" : "Articles from Villamoros Journal";
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Villamoros Journal</title><link>${xml(archive)}</link><atom:link href="${xml(feedUrl)}" rel="self" type="application/rss+xml"/><description>${description}</description><language>${locale.data}</language>${items.join("")}</channel></rss>`, {
    headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "no-cache" },
  });
}
