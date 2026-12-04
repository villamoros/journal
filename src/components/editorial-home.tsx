import { EditorialImage } from "./editorial-image";
import Link from "next/link";
import { connection } from "next/server";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { articleArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";
import { loadEditorialCatalog } from "@/modules/editorial/articles/editorial-catalog";
import { HomeHeader } from "./home-header";
import { ArrowRight, ArrowUpRight } from "./icons";
import { FeaturedCarousel } from "./featured-carousel";

export async function EditorialHome({ locale }: { locale: ArticleLocale }) {
  await connection();
  const es = locale === "es";
  const prefix = `/${locale}`;
  const [feed, catalog] = await Promise.all([loadEditorialFeed(locale, 3), loadEditorialCatalog(locale)]);
  const articles = feed.status === "ready" ? feed.data.items : [];
  const paths = es
    ? [["articulos", "Artículos recientes", "Últimas publicaciones del Journal."], ["series", "Series académicas", "Colecciones de lectura progresiva."], ["comunidad", "Comunidad", "Discusión e ideas compartidas."]]
    : [["articulos", "Recent articles", "Latest Journal publications."], ["series", "Academic series", "Progressive reading collections."], ["comunidad", "Community", "Shared discussion and ideas."]];
  return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} lang={locale}>
      <section className="hero page-shell" aria-labelledby="hero-title">
        <div className="hero-copy">
          <div className="eyebrow"><span />Villamoros Journal</div>
          <h1 id="hero-title">{es ? "Cómo decidimos al construir" : "How we make decisions when building"} <em>software.</em></h1>
          <p>{es ? "Escribo sobre arquitectura, ingeniería e inteligencia artificial a partir de problemas concretos. Qué opciones teníamos, qué pesó en la decisión y qué aprendimos al llevarla a producción." : "I write about architecture, engineering and AI through concrete problems. What options we had, what shaped the decision and what we learned in production."}</p>
          <div className="hero-actions"><Link href={`${prefix}/articulos`} className="button primary">{es ? "Explorar artículos" : "Explore articles"} <ArrowUpRight /></Link></div>
        </div>
        <FeaturedCarousel locale={locale} slides={articles.map((article) => ({
          slug: article.slug, title: article.title, cover: articleArtwork(article),
        }))} />
      </section>
      <nav className="pathways page-shell" aria-label={es ? "Explorar el Journal" : "Explore the Journal"}>
        {paths.map(([path, label, description], index) => <Link href={`${prefix}/${path}`} key={path}><em>0{index + 1} /</em><span><strong>{label}</strong><small>{description}</small></span></Link>)}
      </nav>
      <section className="discovery editorial-discovery page-shell">
        <div className="latest-section">
          <div className="section-heading"><h2>{es ? "Últimos artículos" : "Latest articles"}</h2><Link href={`${prefix}/articulos`}>{es ? "Ver todos" : "View all"} <ArrowRight /></Link></div>
          {articles.length ? <div className="article-grid">
            {articles.map((article) => {
              const href = `${prefix}/articulos/${article.slug}`;
              return <article className="article-card" key={article.editionId}>
                <Link href={href} className="article-image" aria-label={article.title}><EditorialImage src={articleArtwork(article).url} alt="" fill sizes="(max-width: 700px) 100vw, 26vw" /></Link>
                <small>{article.disciplines.map(({ name }) => name).join(" · ")}</small>
                <h3><Link href={href}>{article.title}</Link></h3>
                {article.readingMinutes ? <footer>{article.readingMinutes} min</footer> : null}
              </article>;
            })}
          </div> : <p role="status">{feed.status === "unavailable"
            ? es ? "Los artículos no están disponibles en este momento." : "Articles are currently unavailable."
            : es ? "Todavía no hay artículos publicados en español." : "There are no published articles in English yet."}</p>}
        </div>
        <div className="discipline-section">
          <h2>{es ? "Explora por área" : "Explore by discipline"}</h2>
          <ol>{catalog?.disciplines.map(({ name, slug }, index) => <li key={slug}>
            <Link href={`${prefix}/articulos?discipline=${slug}`}><i /><span>{String(index + 1).padStart(2, "0")}</span><strong>{name}</strong><ArrowRight /></Link>
          </li>)}</ol>
        </div>
      </section>
    </main>
  </>;
}
