import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";
import { loadEditorialCatalog } from "@/modules/editorial/articles/editorial-catalog";
import { HomeHeader } from "./home-header";
import { ArrowRight, ArrowUpRight } from "./icons";

export async function EditorialHome({ locale }: { locale: ArticleLocale }) {
  await connection();
  const es = locale === "es";
  const prefix = `/${locale}`;
  const [feed, catalog] = await Promise.all([loadEditorialFeed(locale, 3), loadEditorialCatalog(locale)]);
  const articles = feed.status === "ready" ? feed.data.items : [];
  const latest = articles[0];
  const paths = es
    ? [["articulos", "Artículos recientes", "Últimas publicaciones del Journal."], ["series", "Series académicas", "Colecciones de lectura progresiva."], ["comunidad", "Comunidad", "Discusión e ideas compartidas."]]
    : [["articulos", "Recent articles", "Latest Journal publications."], ["series", "Academic series", "Progressive reading collections."], ["comunidad", "Community", "Shared discussion and ideas."]];
  return <>
    <HomeHeader />
    <main lang={locale}>
      <section className="hero page-shell" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">{es ? "Ideas, sistemas y decisiones que construyen" : "Ideas, systems and decisions that build"} <em>software.</em></h1>
          <p>{es ? "Ensayos, fundamentos y experiencias sobre ingeniería de software, arquitectura de sistemas, inteligencia artificial y pensamiento tecnológico." : "Essays and practical experience in software engineering, systems architecture, artificial intelligence and technology."}</p>
          <div className="hero-actions"><Link href={`${prefix}/articulos`} className="button primary">{es ? "Explorar artículos" : "Explore articles"} <ArrowUpRight /></Link></div>
        </div>
        <div className="hero-visual">
          <div className="hero-frame"><Image src={latest?.cover?.url ?? "/images/editorial/coastal-cliffs.png"} alt={latest?.cover?.alt ?? ""} fill sizes="(max-width: 900px) 100vw, 48vw" unoptimized={Boolean(latest?.cover)} /></div>
          {latest ? <Link href={`${prefix}/articulos/${latest.slug}`} className="featured-note">
            <b /><small>{es ? "Publicación reciente" : "Recent publication"}</small><h2>{latest.title}</h2><strong>{es ? "Leer artículo" : "Read article"} <ArrowUpRight /></strong>
          </Link> : null}
        </div>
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
                <Link href={href} className="article-image" aria-label={article.title}><Image src={article.cover?.url ?? "/images/editorial/coastal-cliffs.png"} alt="" fill sizes="(max-width: 700px) 100vw, 26vw" unoptimized={Boolean(article.cover)} /></Link>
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
    <footer className="site-footer page-shell"><span>© {new Date().getFullYear()} Villamoros Journal</span><span>{es ? "Ideas, sistemas y tecnología." : "Ideas, systems and technology."}</span></footer>
  </>;
}
