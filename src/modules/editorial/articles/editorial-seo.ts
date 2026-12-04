import type { Metadata } from "next";
import { journalPathAlternates, journalSiteUrl } from "@/shared/config/site-url";
import { parseArchiveFilters, type ArchiveParams, type ArticleDetail, type ArticleLocale } from "./article-contract";
import { articleArtwork } from "./editorial-artwork";

export function articlePath(locale: ArticleLocale, slug: string) {
  return `/${locale}/articulos/${slug}`;
}

export function archiveMetadata(locale: ArticleLocale, params: ArchiveParams): Metadata {
  const input = parseArchiveFilters(locale, params);
  const query = new URLSearchParams();
  for (const key of ["discipline", "series", "type", "time", "q"] as const) {
    if (input[key]) query.set(key, input[key]);
  }
  if (input.sort === "short") query.set("sort", input.sort);
  const filtered = query.size > 0;
  if (input.page > 1) query.set("page", String(input.page));
  return {
    title: locale === "es" ? "Archivo editorial — Villamoros Journal" : "Editorial archive — Villamoros Journal",
    alternates: journalPathAlternates(locale, `/articulos${query.size ? `?${query}` : ""}`, query.size === 0),
    ...(filtered && { robots: { index: false, follow: true } }),
  };
}

export function articleSeo(locale: ArticleLocale, article: ArticleDetail, translationSlug?: string) {
  const origin = journalSiteUrl();
  const path = articlePath(locale, article.slug);
  const other = locale === "es" ? "en" : "es";
  const canonical = origin ? new URL(path, origin).href : path;
  const cover = articleArtwork(article);
  const image = origin ? new URL(cover.url, origin).href : undefined;
  const description = article.seoDescription || article.excerpt || article.dek || undefined;
  const author = article.author?.name || undefined;
  const title = article.seoTitle || article.title;
  const metadata: Metadata = {
    title: `${title} — Villamoros Journal`,
    description,
    ...(article.noIndex && { robots: { index: false } }),
    alternates: {
      ...journalPathAlternates(locale, `/articulos/${article.slug}`, false),
      languages: origin && translationSlug && !article.noIndex ? {
        [locale]: canonical, [other]: new URL(articlePath(other, translationSlug), origin).href,
      } : undefined,
    },
    openGraph: {
      type: "article", title, description, url: canonical, siteName: "Villamoros Journal",
      locale: locale === "es" ? "es_CO" : "en_US",
      publishedTime: article.publishedAt ?? undefined, modifiedTime: article.updatedAt,
      ...(image && { images: [{ url: image, alt: cover.alt || article.title }] }),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image && { images: [image] }) },
  };
  const schema = origin && !article.noIndex ? {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: article.title, description,
    url: canonical, mainEntityOfPage: canonical, inLanguage: locale, image,
    datePublished: article.publishedAt ?? undefined, dateModified: article.updatedAt,
    author: author ? { "@type": "Person", name: author } : undefined,
    publisher: { "@type": "Organization", name: "Villamoros Journal", url: origin.href },
  } : undefined;
  return { metadata, jsonLd: schema ? JSON.stringify(schema).replace(/</g, "\\u003c") : undefined };
}
