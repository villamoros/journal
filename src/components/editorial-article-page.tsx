import type { Metadata } from "next";
import { EditorialImage } from "./editorial-image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import type { ArticleDetail, ArticleLocale, ArticleSummary, EditorialBlock } from "@/modules/editorial/articles/article-contract";
import { loadEditorialDetail, loadEditorialFeed, loadHistoricalArticleSlug, publishedTranslation } from "@/modules/editorial/articles/article-service";
import { articlePath, articleSeo } from "@/modules/editorial/articles/editorial-seo";
import { loadEditorialSeries, seriesPath } from "@/modules/editorial/articles/editorial-series";
import { ArticleHeroActions } from "./article-actions";
import { ArticleDiscussion } from "./article-discussion";
import { EditorialRichText } from "./editorial-rich-text";
import { EditorialMediaBlock } from "./editorial-media-block";
import { articleArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { HomeHeader } from "./home-header";
import { ArrowRight, CheckSquare, Layers } from "./icons";
import { ReadingControls, ReadingTime } from "./reader-article-controls";

export type EditorialArticleProps = { params: Promise<{ slug: string }> };

async function redirectOrNotFound(locale: ArticleLocale, slug: string): Promise<never> {
  const current = await loadHistoricalArticleSlug(locale, slug);
  if (current) permanentRedirect(articlePath(locale, current));
  notFound();
}

export async function editorialMetadata(locale: ArticleLocale, slug: string): Promise<Metadata> {
  const detail = await loadEditorialDetail(locale, slug);
  if (detail.status === "missing") return redirectOrNotFound(locale, slug);
  if (detail.status === "unavailable") return { robots: { index: false } };

  return articleSeo(locale, detail.article, await publishedTranslation(locale, slug)).metadata;
}

function ArticleBlock({ block, anchor, english }: { block: EditorialBlock; anchor: string; english: boolean }) {
  switch (block.__typename) {
    case "TextSection": {
      const Heading = block.headingLevel === 3 ? "h3" : "h2";
      return <section id={anchor}>{block.heading && <Heading>{block.heading}</Heading>}
        <EditorialRichText raw={block.content?.raw} nestedHeadings={Boolean(block.heading)} /></section>;
    }
    case "CalloutBlock":
    case "FigureBlock":
    case "CodeBlock":
    case "QuoteBlock":
    case "TableBlock":
      return <EditorialMediaBlock block={block} anchor={anchor} english={english} />;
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
  if (detail.status === "missing") return redirectOrNotFound(locale, slug);
  if (detail.status === "unavailable") return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} className="page-shell archive-empty" lang={locale}>
      <h1>{es ? "El artículo no está disponible en este momento" : "The article is currently unavailable"}</h1>
      <Link href={`/${locale}/articulos`}>{es ? "Volver al archivo" : "Back to the archive"}</Link>
    </main>
  </>;

  const { article } = detail;
  const [feed, translation, series] = await Promise.all([
    loadEditorialFeed(locale, 4), publishedTranslation(locale, slug),
    article.series ? loadEditorialSeries(locale, article.series.slug) : null,
  ]);
  const related = feed.status === "ready" ? feed.data.items.filter((item) => item.editionId !== article.editionId).slice(0, 3) : [];
  const order = series?.status === "ready" ? series.data.readingOrder : [];
  const index = order.findIndex((item) => item.slug === article.slug);
  return <EditorialArticle locale={locale} article={{ ...article, translationSlug: translation ?? null }} related={related}
    seriesHref={series?.status === "ready" ? seriesPath(locale, series.data.slug) : undefined}
    nextInSeries={index < 0 ? undefined : order[index + 1]} />;
}

export function EditorialArticle({ locale, article, related = [], preview = false, seriesHref, nextInSeries }: {
  locale: ArticleLocale;
  article: ArticleDetail;
  related?: ArticleSummary[];
  preview?: boolean;
  seriesHref?: string;
  nextInSeries?: { slug: string; title: string };
}) {
  const es = locale === "es";
  const other = es ? "en" : "es";
  const alternate = article.translationSlug ? articlePath(other, article.translationSlug) : null;
  const readerArticle = { id: article.editionId, locale, title: article.title, slug: article.slug };
  const cover = articleArtwork(article);
  const anchors = articleAnchors(article.bodyBlocks);
  const toc = article.bodyBlocks.flatMap((block, index) => block.__typename === "TextSection" && block.heading
    ? [{ heading: block.heading, anchor: anchors[index] }] : []);
  const date = article.publishedAt && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Bogota" }).format(new Date(article.publishedAt));
  const jsonLd = preview ? undefined : articleSeo(locale, article).jsonLd;

  return <>
    {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
    <HomeHeader articleAlternate={alternate} />
    <main id="journal-main" tabIndex={-1} className="article-page" lang={locale}>
      {preview ? <p className="content-source page-shell" role="status">{es ? "Vista previa del borrador" : "Draft preview"}</p> : null}
      <header className="article-hero">
        <EditorialImage src={cover.url} alt={cover.alt} fill sizes="100vw" loading="eager" fetchPriority="high" />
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
          {article.bodyBlocks.map((block, index) => {
            if (index === 0 && block.__typename === "FigureBlock" && block.asset?.url === cover.url) {
              return block.caption ? <figure className="editorial-figure" key={block.id}><figcaption>{block.caption}</figcaption></figure> : null;
            }
            return <ArticleBlock key={block.id} block={block} anchor={anchors[index]} english={!es} />;
          })}
          {preview ? null : <ReadingControls article={readerArticle} trackable={article.bodyBlocks.length > 0} />}
          {!alternate && !preview ? <p className="editorial-translation-note">{es ? "Este artículo aún no está disponible en inglés." : "This article is not yet available in Spanish."}</p> : null}
          {preview ? null : <ArticleDiscussion locale={locale} slug={article.slug} />}
        </article>
        <aside className="article-sidebar">
          {article.series ? <section className="series-card">
            <h2 className="sidebar-title"><Layers />{article.series.name}</h2>
            {nextInSeries && <p><Link href={articlePath(locale, nextInSeries.slug)}>
              {es ? "Siguiente lectura" : "Next reading"} <strong>{nextInSeries.title}</strong>
            </Link></p>}
            <Link className="series-link" href={seriesHref ?? `/${locale}/articulos?series=${article.series.slug}`}>
              {seriesHref ? es ? "Volver a la serie" : "Back to the series" : es ? "Ver artículos de la serie" : "View series articles"} <ArrowRight />
            </Link>
          </section> : null}
          {!preview && !alternate && <p className="series-reading-note">
            {es ? "Este artículo aún no tiene versión en inglés." : "This article has no Spanish edition yet."}{" "}
            <Link href={`/${other}/articulos`} hrefLang={other}>{es ? "Ver el archivo en inglés" : "Browse the Spanish archive"}</Link>
          </p>}
          {article.disciplines.length ? <section className="related-disciplines"><h2>{es ? "Disciplinas" : "Disciplines"}</h2><div>{article.disciplines.map(({ slug, name }) => <Link key={slug} href={`/${locale}/articulos?discipline=${slug}`}>{name}</Link>)}</div></section> : null}
          {related.length ? <section className="recommended-articles"><h2>{es ? "Más artículos" : "More articles"}</h2>{related.map((item) => <Link key={item.editionId} href={articlePath(locale, item.slug)}>{item.title}</Link>)}</section> : null}
        </aside>
      </div>
    </main>
  </>;
}
