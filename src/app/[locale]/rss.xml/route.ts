import { articleLocaleSchema } from "@/modules/editorial/articles/article-contract";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";
import { journalSiteUrl } from "@/shared/config/site-url";

function xml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = articleLocaleSchema.safeParse((await params).locale);
  if (!locale.success) return new Response(null, { status: 404 });
  const origin = journalSiteUrl();
  if (!origin) return new Response(null, { status: 503 });
  const feed = await loadEditorialFeed(locale.data, 24);
  if (feed.status !== "ready") return new Response(null, { status: 503 });
  const archive = new URL(`/${locale.data}/articulos`, origin).href;
  const items = feed.data.items.filter((article) => !article.noIndex).map((article) => {
    const link = `${archive}/${article.slug}`;
    const date = article.publishedAt ? `<pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>` : "";
    return `<item><title>${xml(article.title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(article.editionId)}</guid><description>${xml(article.excerpt ?? "")}</description>${date}</item>`;
  });
  const description = locale.data === "es" ? "Artículos de Villamoros Journal" : "Articles from Villamoros Journal";
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Villamoros Journal</title><link>${xml(archive)}</link><description>${description}</description><language>${locale.data}</language>${items.join("")}</channel></rss>`, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
