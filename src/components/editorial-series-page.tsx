import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articlePath } from "@/modules/editorial/articles/editorial-seo";
import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialSeries, seriesPath, type SeriesDetail } from "@/modules/editorial/articles/editorial-series";
import { journalPathAlternates, journalSiteUrl } from "@/shared/config/site-url";
import { catalogArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { EditorialImage } from "./editorial-image";
import { HomeHeader } from "./home-header";
import { FollowSeries } from "./follow-series";

export type EditorialSeriesProps = { params: Promise<{ slug: string }> };

export async function seriesMetadata(locale: ArticleLocale, slug: string): Promise<Metadata> {
  const result = await loadEditorialSeries(locale, slug);
  if (result.status === "missing") notFound();
  if (result.status !== "ready") return { robots: { index: false } };
  const { data } = result;
  const other = locale === "es" ? "en" : "es";
  const origin = journalSiteUrl();
  const alternate = data.translationSlug && origin
    ? await loadEditorialSeries(other, data.translationSlug) : null;
  const alternates = journalPathAlternates(locale, `/series/${slug}`, false);
  return {
    title: `${data.name} — Villamoros Journal`, description: data.description ?? undefined,
    alternates: {
      ...alternates,
      languages: origin && alternate?.status === "ready" && alternate.data.id === data.id && alternate.data.translationSlug === slug
        ? { [locale]: alternates.canonical, [other]: new URL(seriesPath(other, alternate.data.slug), origin).href } : undefined,
    },
  };
}

export async function EditorialSeriesPage({ locale, slug }: { locale: ArticleLocale; slug: string }) {
  const es = locale === "es";
  const other = es ? "en" : "es";
  const result = await loadEditorialSeries(locale, slug);
  if (result.status === "missing") notFound();
  if (result.status !== "ready") return <>
    <HomeHeader articleAlternate={null} />
    <main id="journal-main" tabIndex={-1} className="page-shell archive-empty" lang={locale}>
      <h1>{es ? "La serie no está disponible en este momento" : "The series is currently unavailable"}</h1>
      <Link href={`/${locale}/series`}>{es ? "Volver a series" : "Back to series"}</Link>
    </main>
  </>;

  const { data } = result;
  const alternate = data.translationSlug ? await loadEditorialSeries(other, data.translationSlug) : null;
  const alternatePath = alternate?.status === "ready" && alternate.data.id === data.id ? seriesPath(other, alternate.data.slug) : null;
  const first = data.readingOrder[0];
  const links = (articles: SeriesDetail["readingOrder"]) => <ol className="series-reading-links">
    {articles.map((article) => <li key={article.id}>
      <Link href={articlePath(locale, article.slug)}>{article.title}</Link>
      {article.readingMinutes ? <span>{article.readingMinutes} min</span> : null}
    </li>)}
  </ol>;

  return <>
    <HomeHeader articleAlternate={alternatePath} />
    <main id="journal-main" tabIndex={-1} className="page-shell journal-series series-reading" lang={locale}>
      <Link className="series-back" href={`/${locale}/series`}>← {es ? "Todas las series" : "All series"}</Link>
      <header className="journal-series-feature">
        <div className="journal-series-picture">
          <EditorialImage src={data.coverAsset?.url ?? catalogArtwork(data.slug, data.name)} alt="" fill sizes="(max-width: 720px) 100vw, 48vw" />
        </div>
        <div className="journal-series-summary">
          <h1>{data.name}</h1>
          {data.description && <p>{data.description}</p>}
          {first && <Link className="button primary" href={articlePath(locale, first.slug)}>{es ? "Empezar a leer" : "Start reading"} →</Link>}
          <FollowSeries seriesKey={data.seriesId || data.slug} locale={locale} />
        </div>
      </header>
      {!alternatePath && <p className="series-reading-note">
        {es ? "Esta serie aún no tiene traducción al inglés." : "This series has no Spanish translation yet."}{" "}
        <Link href={`/${other}/series`} hrefLang={other}>{es ? "Ver series en inglés" : "Browse series in Spanish"}</Link>
      </p>}
      <section aria-labelledby="series-reading-order">
        <h2 id="series-reading-order">{es ? "Orden de lectura" : "Reading order"}</h2>
        {data.chapters.map((chapter) => <section key={chapter.id} id={`capitulo-${chapter.id}`} className="series-chapter">
          {(chapter.volume || chapter.part) && <p className="eyebrow">{[chapter.volume?.label || chapter.volume?.title, chapter.part?.title].filter(Boolean).join(" / ")}</p>}
          <h3>{chapter.title}</h3>
          {chapter.summary && <p>{chapter.summary}</p>}
          {chapter.articles.length ? links(chapter.articles) : <p>{es ? "El capítulo aún no tiene artículos publicados." : "This chapter has no published articles yet."}</p>}
        </section>)}
        {data.unassigned.length > 0 && <section className="series-chapter">
          <h3>{es ? "Lecturas de la serie" : "Additional reading"}</h3>
          {links(data.unassigned)}
        </section>}
        {!data.chapters.length && !data.unassigned.length && <p>{es ? "Las primeras lecturas están en preparación." : "The first readings are in preparation."}</p>}
      </section>
    </main>
  </>;
}
