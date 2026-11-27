import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import type { ArticleDetail, ArticleLocale, ArticleSummary, EditorialBlock } from "@/modules/editorial/articles/article-contract";
import { loadEditorialDetail, loadEditorialFeed } from "@/modules/editorial/articles/article-service";
import { journalSiteUrl } from "@/shared/config/site-url";
import { ArticleHeroActions } from "./article-actions";
import { CommunityDiscussions } from "./community-discussions";
import { EditorialRichText } from "./editorial-rich-text";
import { HomeHeader } from "./home-header";
import { ArrowRight, CheckSquare, Layers } from "./icons";
import { ReadingControls, ReadingTime } from "./reader-article-controls";

export type EditorialArticleProps = { params: Promise<{ slug: string }> };

function articlePath(locale: ArticleLocale, slug: string) {
  return `/${locale}/articulos/${slug}`;
}

export async function editorialMetadata(locale: ArticleLocale, slug: string): Promise<Metadata> {
  const detail = await loadEditorialDetail(locale, slug);
  if (detail.status === "missing") notFound();
  if (detail.status === "unavailable") return { robots: { index: false } };

  const { article } = detail;
  const other = locale === "es" ? "en" : "es";
  const origin = journalSiteUrl();
  return {
    title: `${article.seoTitle || article.title} — Villamoros Journal`,
    description: article.seoDescription || article.excerpt || article.dek || undefined,
    robots: article.noIndex ? { index: false } : undefined,
    metadataBase: origin,
    alternates: origin ? {
      canonical: articlePath(locale, article.slug),
      languages: article.translationSlug ? {
        [locale]: articlePath(locale, article.slug),
        [other]: articlePath(other, article.translationSlug),
      } : undefined,
    } : undefined,
  };
}

function ArticleBlock({ block, anchor }: { block: EditorialBlock; anchor: string }) {
  switch (block.__typename) {
    case "TextSection": {
      if (!block.heading) return null;
      const Heading = block.headingLevel === 3 ? "h3" : "h2";
      return <section id={anchor}><Heading>{block.heading}</Heading><EditorialRichText raw={block.content?.raw} /></section>;
    }
    case "FigureBlock":
      return block.asset ? <figure className="editorial-figure">
        <Image src={block.asset.url} alt={block.alt ?? ""} width={900} height={500} unoptimized />
        {block.caption ? <figcaption>{block.caption}</figcaption> : null}
      </figure> : null;
    case "CalloutBlock":
      return <aside className="editorial-callout">{block.title ? <strong>{block.title}</strong> : null}<EditorialRichText raw={block.content?.raw} /></aside>;
    case "CodeBlock":
      return <figure className="editorial-code">{block.caption ? <figcaption>{block.caption}</figcaption> : null}<pre><code>{block.code}</code></pre></figure>;
    case "QuoteBlock":
      return <blockquote>{block.quote}{block.attribution ? <footer>— {block.attribution}</footer> : null}</blockquote>;
    case "TableBlock": {
      if (!block.data || typeof block.data !== "object") return null;
      const { headers, rows } = block.data as Record<string, unknown>;
      if (!Array.isArray(headers) || !headers.length || !headers.every((cell) => typeof cell === "string") || !Array.isArray(rows)) return null;
      const validRows = rows.filter((row): row is string[] => Array.isArray(row) && row.length === headers.length && row.every((cell) => typeof cell === "string"));
      return <div className="editorial-table">
        {block.accessibleSummary ? <p id={anchor}>{block.accessibleSummary}</p> : null}
        <table aria-describedby={block.accessibleSummary ? anchor : undefined}>
          {block.caption ? <caption>{block.caption}</caption> : null}
          <thead><tr>{headers.map((cell, index) => <th key={index} scope="col">{cell}</th>)}</tr></thead>
          <tbody>{validRows.map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>;
    }
    default: return null;
  }
}

function articleAnchors(blocks: EditorialBlock[]) {
  const used = new Set<string>();
  return blocks.map((block, index) => {
    const base = block.anchorId && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(block.anchorId) ? block.anchorId : `section-${index + 1}`;
    let anchor = base;
    for (let suffix = 2; used.has(anchor); suffix++) anchor = `${base}-${suffix}`;
    used.add(anchor);
    return anchor;
  });
}

export async function EditorialArticlePage({ locale, slug }: { locale: ArticleLocale; slug: string }) {
  const es = locale === "es";
  const detail = await loadEditorialDetail(locale, slug);
  if (detail.status === "missing") notFound();
  if (detail.status === "unavailable") return <>
    <HomeHeader />
    <main className="page-shell archive-empty" lang={locale}>
      <h1>{es ? "El artículo no está disponible en este momento" : "The article is currently unavailable"}</h1>
      <Link href={`/${locale}/articulos`}>{es ? "Volver al archivo" : "Back to the archive"}</Link>
    </main>
  </>;

  const { article } = detail;
  const feed = await loadEditorialFeed(locale, 4);
  const related = feed.status === "ready" ? feed.data.items.filter((item) => item.editionId !== article.editionId).slice(0, 3) : [];
  return <EditorialArticle locale={locale} article={article} related={related} />;
}

export function EditorialArticle({ locale, article, related = [], preview = false }: {
  locale: ArticleLocale;
  article: ArticleDetail;
  related?: ArticleSummary[];
  preview?: boolean;
}) {
  const es = locale === "es";
  const other = es ? "en" : "es";
  const alternate = article.translationSlug ? articlePath(other, article.translationSlug) : null;
  const readerArticle = { id: article.editionId, locale, title: article.title, slug: article.slug };
  const anchors = articleAnchors(article.bodyBlocks);
  const toc = article.bodyBlocks.flatMap((block, index) => block.__typename === "TextSection" && block.heading
    ? [{ heading: block.heading, anchor: anchors[index] }] : []);
  const date = article.publishedAt && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Bogota" }).format(new Date(article.publishedAt));

  return <>
    <HomeHeader articleAlternate={alternate} />
    <main className="article-page" lang={locale}>
      {preview ? <p className="content-source page-shell" role="status">{es ? "Vista previa del borrador" : "Draft preview"}</p> : null}
      <header className="article-hero">
        <Image src={article.cover?.url ?? "/images/editorial/coastal-cliffs.png"} alt={article.cover?.alt ?? ""} fill sizes="100vw" unoptimized={Boolean(article.cover)} />
        <div className="article-hero-overlay" />
        <div className="article-hero-content page-shell">
          {article.disciplines.length ? <div className="article-kicker"><span />{article.disciplines.map(({ name }) => name).join(" · ")}</div> : null}
          <h1>{article.title}</h1>
          {article.dek ? <p>{article.dek}</p> : null}
          <div className="article-byline"><span>
            {article.author ? <strong>{article.author.name}</strong> : null}
            <small>{date ? <time dateTime={article.publishedAt ?? undefined}>{date}</time> : null}
              {article.readingMinutes ? <span className="editorial-reading-time"><ReadingTime minutes={article.readingMinutes} /></span> : null}
            </small>
          </span></div>
          {preview ? null : <ArticleHeroActions article={readerArticle} />}
        </div>
      </header>
      <div className="article-reading-layout page-shell">
        <aside className="article-toc">
          <div className="toc-sticky">
            {toc.length ? <nav aria-label={es ? "En este artículo" : "In this article"}>
              <h2>{es ? "En este artículo" : "In this article"}</h2>
              <ol>{toc.map(({ heading, anchor }, index) => <li key={anchor}><a href={`#${anchor}`}><span>{index + 1}.</span>{heading}</a></li>)}</ol>
            </nav> : null}
            {article.resources.some(({ asset }) => asset) ? <section className="article-resources editorial-resources">
              <h2>{es ? "Recursos" : "Resources"}</h2>
              {article.resources.map(({ id, asset, label }) => asset ? <a key={id} href={asset.url} className="resource-button">{label}</a> : null)}
            </section> : null}
          </div>
        </aside>
        <article className="article-body">
          {article.summary ? <div className="article-summary"><CheckSquare /><div><EditorialRichText raw={article.summary.raw} /></div></div> : null}
          {article.bodyBlocks.map((block, index) => <ArticleBlock key={block.id} block={block} anchor={anchors[index]} />)}
          {preview ? null : <ReadingControls article={readerArticle} trackable={article.bodyBlocks.length > 0} />}
          {!alternate && !preview ? <p className="editorial-translation-note">{es ? "Este artículo aún no está disponible en inglés." : "This article is not yet available in Spanish."}</p> : null}
          {preview ? null : <CommunityDiscussions locale={locale} source={{ view: "article", slug: article.slug }} />}
        </article>
        <aside className="article-sidebar">
          {article.series ? <section className="series-card"><h2 className="sidebar-title"><Layers />{article.series.name}</h2><Link className="series-link" href={`/${locale}/articulos?series=${article.series.slug}`}>{es ? "Ver artículos de la serie" : "View series articles"} <ArrowRight /></Link></section> : null}
          {article.disciplines.length ? <section className="related-disciplines"><h2>{es ? "Disciplinas" : "Disciplines"}</h2><div>{article.disciplines.map(({ slug, name }) => <Link key={slug} href={`/${locale}/articulos?discipline=${slug}`}>{name}</Link>)}</div></section> : null}
          {related.length ? <section className="recommended-articles"><h2>{es ? "Más artículos" : "More articles"}</h2>{related.map((item) => <Link key={item.editionId} href={articlePath(locale, item.slug)}>{item.title}</Link>)}</section> : null}
        </aside>
      </div>
    </main>
  </>;
}
