"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { ArrowRight, ArrowUpRight, Bookmark, Search } from "./icons";
import type { ArticleSummary } from "@/modules/editorial/articles/article-contract";

type ArchiveArticle = {
  title: string;
  description: string;
  discipline: string;
  language: "ES" | "EN";
  type: "Artículo" | "Ensayo" | "Guía";
  date: string;
  minutes: number;
  image: string;
  slug: string;
};

const demoArticles: readonly ArchiveArticle[] = [
  { title: "Diagramas de arquitectura que ayudan a pensar, no solo a documentar.", description: "Cómo usar la arquitectura como herramienta de diseño, comunicación y toma de decisiones.", discipline: "Ingeniería de Software", language: "ES", type: "Guía", date: "10 nov 2026", minutes: 12, image: "/images/editorial/modular-blocks.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
  { title: "Agentes de IA en producción: patrones, riesgos y decisiones de diseño.", description: "Lecciones prácticas para llevar agentes de IA del prototipo a sistemas reales y confiables.", discipline: "Inteligencia Artificial", language: "ES", type: "Artículo", date: "05 nov 2026", minutes: 15, image: "/images/editorial/coastal-cliffs.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
  { title: "Los errores arquitectónicos que descubres cuando una aplicación crece.", description: "Patrones, anti-patrones y señales tempranas para evitar deuda arquitectónica.", discipline: "Arquitectura de Software", language: "ES", type: "Ensayo", date: "31 oct 2026", minutes: 8, image: "/images/editorial/windswept-pine.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
  { title: "Confiabilidad y resiliencia en sistemas distribuidos.", description: "Principios, patrones y prácticas para construir sistemas que se recuperan y evolucionan.", discipline: "Ingeniería de Sistemas", language: "ES", type: "Artículo", date: "27 oct 2026", minutes: 14, image: "/images/editorial/coastal-cliffs.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
  { title: "Cómo tomar mejores decisiones tecnológicas en contextos de incertidumbre.", description: "Un marco práctico para evaluar opciones, gestionar riesgos y alinear tecnología con estrategia.", discipline: "Estrategia Tecnológica", language: "ES", type: "Ensayo", date: "20 oct 2026", minutes: 11, image: "/images/editorial/coastal-cliffs.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
  { title: "Arquitectura evolutiva: diseñar para el cambio, no contra él.", description: "Principios y decisiones que permiten que la arquitectura evolucione con el negocio y el contexto.", discipline: "Arquitectura de Software", language: "ES", type: "Artículo", date: "16 oct 2026", minutes: 13, image: "/images/editorial/windswept-pine.png", slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
] as const;

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type ArticleArchiveProps = { initialDiscipline?: string; articles?: ArticleSummary[]; locale?: "es" | "en"; source?: "hygraph" | "demo" };

export function ArticleArchive({ initialDiscipline = "Todas", articles: providerArticles = [], locale = "es", source = "demo" }: ArticleArchiveProps) {
  const copy = locale === "es" ? { all: "Todos", allFemale: "Todas", source: "Contenido de demostración: Hygraph está conectado, pero el modelo ArticleEdition aún no está publicado.", results: "resultados", result: "resultado", empty: "No encontramos artículos", emptyHelp: "Prueba con otros términos o elimina alguno de los filtros.", clear: "Limpiar filtros" } : { all: "All", allFemale: "All", source: "Demo content: Hygraph is connected, but the ArticleEdition model has not been published yet.", results: "results", result: "result", empty: "No articles found", emptyHelp: "Try another search or remove a filter.", clear: "Clear filters" };
  const routePrefix = `/${locale}`;
  const articles = useMemo<readonly ArchiveArticle[]>(() => providerArticles.length ? providerArticles.map((article) => ({ title: article.title, description: article.excerpt ?? "", discipline: article.disciplines[0]?.name ?? (locale === "es" ? "Editorial" : "Editorial"), language: locale.toUpperCase() as "ES" | "EN", type: locale === "es" ? "Artículo" : "Artículo", date: article.publishedAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(article.publishedAt)) : "", minutes: article.readingMinutes ?? 8, image: article.cover?.url ?? "/images/editorial/coastal-cliffs.png", slug: article.slug })) : demoArticles, [locale, providerArticles]);
  const [query, setQuery] = useState("");
  const [discipline, setDiscipline] = useState(initialDiscipline);
  const [language, setLanguage] = useState("Todos");
  const [type, setType] = useState("Todos");
  const [readingTime, setReadingTime] = useState("Todos");
  const [sort, setSort] = useState("Recientes");
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const deferredQuery = useDeferredValue(query);

  const filteredArticles = useMemo(() => {
    const normalizedQuery = normalize(deferredQuery.trim());
    return articles
      .filter((article) => !normalizedQuery || normalize(`${article.title} ${article.description} ${article.discipline}`).includes(normalizedQuery))
      .filter((article) => discipline === "Todas" || article.discipline === discipline)
      .filter((article) => language === "Todos" || article.language === language)
      .filter((article) => type === "Todos" || article.type === type)
      .filter((article) => readingTime === "Todos" || (readingTime === "Hasta 10 min" ? article.minutes <= 10 : article.minutes > 10))
      .toSorted((first, second) => sort === "Lectura corta" ? first.minutes - second.minutes : second.date.localeCompare(first.date));
  }, [articles, deferredQuery, discipline, language, readingTime, sort, type]);

  function toggleSaved(title: string) {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title); else next.add(title);
      return next;
    });
  }

  return (
    <div className="archive-explorer">
      <div className={`content-source ${source}`} role="status"><span />{source === "hygraph" ? "Hygraph CMS" : copy.source}</div>
      <div className="archive-controls" aria-label="Filtros del archivo editorial">
        <label className="archive-search">
          <span className="sr-only">Buscar artículos</span>
          <Search />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === "es" ? "Buscar artículos, temas o ideas..." : "Search articles, topics or ideas..."} />
        </label>
        <label><span className="sr-only">{locale === "es" ? "Disciplina" : "Discipline"}</span><select value={discipline} onChange={(event) => setDiscipline(event.target.value)}><option value="Todas">{locale === "es" ? "Todas" : "All disciplines"}</option><option>Arquitectura de Software</option><option>Ingeniería de Software</option><option>Inteligencia Artificial</option><option>Ingeniería de Sistemas</option><option>Estrategia Tecnológica</option></select></label>
        <label><span className="sr-only">{locale === "es" ? "Idioma" : "Language"}</span><select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="Todos">{locale === "es" ? "Todos" : "All languages"}</option><option>ES</option><option>EN</option></select></label>
        <label><span className="sr-only">{locale === "es" ? "Tipo" : "Type"}</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="Todos">{locale === "es" ? "Todos" : "All types"}</option><option>Artículo</option><option>Ensayo</option><option>Guía</option></select></label>
        <label><span className="sr-only">Tiempo de lectura</span><select value={readingTime} onChange={(event) => setReadingTime(event.target.value)}><option>Todos</option><option>Hasta 10 min</option><option>Más de 10 min</option></select></label>
        <label><span className="sr-only">Ordenar por</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option>Recientes</option><option>Lectura corta</option></select></label>
      </div>

      <article className="archive-featured">
        <Link className="archive-featured-image" href={`${routePrefix}/articulos/por-que-aprender-frameworks-no-es-suficiente`}>
          <Image src="/images/editorial/windswept-pine.png" alt="Árbol mediterráneo frente a las montañas y el mar" fill sizes="(max-width: 760px) 100vw, 42vw" />
        </Link>
        <div className="archive-featured-copy">
          <div className="eyebrow"><span />Artículo destacado</div>
          <h2><Link href={`${routePrefix}/articulos/por-que-aprender-frameworks-no-es-suficiente`}>{locale === "es" ? <>Por qué aprender <em>frameworks</em> no es suficiente para comprender la arquitectura.</> : <>Why learning <em>frameworks</em> is not enough to understand architecture.</>}</Link></h2>
          <p>Una mirada crítica al aprendizaje en ingeniería de software y una propuesta para desarrollar una comprensión arquitectónica más profunda y duradera.</p>
          <footer><small>{locale === "es" ? "Arquitectura de Software · 14 nov 2026 · 18 min" : "Software Architecture · Nov 14, 2026 · 18 min"}</small><Link href={`${routePrefix}/articulos/por-que-aprender-frameworks-no-es-suficiente`} className="button primary">{locale === "es" ? "Leer artículo" : "Read article"} <ArrowUpRight /></Link></footer>
        </div>
      </article>

      <div className="archive-results-heading" aria-live="polite">
        <span>{filteredArticles.length} {filteredArticles.length === 1 ? copy.result : copy.results}</span>
        {(query || discipline !== "Todas" || language !== "Todos" || type !== "Todos" || readingTime !== "Todos") && <button type="button" onClick={() => { setQuery(""); setDiscipline("Todas"); setLanguage("Todos"); setType("Todos"); setReadingTime("Todos"); }}>{copy.clear}</button>}
      </div>

      {filteredArticles.length ? (
        <div className="archive-article-grid">
          {filteredArticles.map((article) => (
            <article className="archive-article" key={article.title}>
              <Link href={`${routePrefix}/articulos/${article.slug}`} className="archive-article-image"><Image src={article.image} alt="" fill sizes="(max-width: 680px) 38vw, 13vw" /></Link>
              <div className="archive-article-copy">
                <small><span />{article.discipline}</small>
                <h3><Link href={`${routePrefix}/articulos/${article.slug}`}>{article.title}</Link></h3>
                <p>{article.description}</p>
                <footer><span>{article.date} · {article.minutes} min</span><button type="button" className={saved.has(article.title) ? "saved" : ""} aria-label={`${saved.has(article.title) ? "Quitar de guardados" : "Guardar"}: ${article.title}`} aria-pressed={saved.has(article.title)} onClick={() => toggleSaved(article.title)}><Bookmark /></button></footer>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="archive-empty"><h2>{copy.empty}</h2><p>{copy.emptyHelp}</p></div>}

      <nav className="archive-pagination" aria-label="Paginación del archivo">
        <button type="button" disabled>← <span>Anterior</span></button>
        <a href="#archive-top" aria-current="page">1</a><a href="#archive-top">2</a><a href="#archive-top">3</a><a href="#archive-top">4</a><a href="#archive-top">5</a><span>…</span><a href="#archive-top">12</a>
        <button type="button"><span>Siguiente</span> <ArrowRight /></button>
      </nav>
    </div>
  );
}
