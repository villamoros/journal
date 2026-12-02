import Image from "next/image";
import Link from "next/link";

import { articleListQuerySchema, type ArticleListQuery, type ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialArchive } from "@/modules/editorial/articles/article-service";
import { articleArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { ArrowRight, Search } from "./icons";

const copy = {
  es: { search: "Buscar artículos", discipline: "Disciplina", series: "Serie", type: "Formato", time: "Tiempo de lectura", sort: "Orden", recent: "Más recientes", shortest: "Lectura más corta", short: "Hasta 10 min", long: "Más de 10 min", all: "Todos", clear: "Limpiar filtros", unavailable: "El archivo editorial no está disponible en este momento.", empty: "Todavía no hay artículos publicados en español.", noResults: "No encontramos artículos con estos filtros.", total: "Resultados", previous: "Anterior", next: "Siguiente", page: "Página", formats: ["Artículo", "Ensayo", "Guía", "Estudio de caso"] },
  en: { search: "Search articles", discipline: "Discipline", series: "Series", type: "Format", time: "Reading time", sort: "Sort", recent: "Most recent", shortest: "Shortest reads", short: "Up to 10 min", long: "Over 10 min", all: "All", clear: "Clear filters", unavailable: "The editorial archive is currently unavailable.", empty: "There are no published articles in English yet.", noResults: "No articles match these filters.", total: "Results", previous: "Previous", next: "Next", page: "Page", formats: ["Article", "Essay", "Guide", "Case study"] },
};

export type ArchiveParams = Record<string, string | string[] | undefined>;

export async function ArticleArchive({ locale, params }: { locale: ArticleLocale; params: ArchiveParams }) {
  const parsed = articleListQuerySchema.safeParse({
    ...params, locale, limit: 12, discipline: params.discipline || params.disciplina || undefined,
    series: params.series || undefined, type: params.type || undefined, time: params.time || undefined,
  });
  const input: ArticleListQuery = parsed.success ? parsed.data : { locale, page: 1, limit: 12, sort: "recent" };
  const feed = await loadEditorialArchive(input);
  const labels = copy[locale];
  const path = `/${locale}/articulos`;
  const filtered = Boolean(input.q || input.discipline || input.series || input.type || input.time);
  function pageHref(page: number) {
    const query = new URLSearchParams({ page: String(page) });
    for (const key of ["q", "discipline", "series", "type", "time", "sort"] as const) {
      if (input[key]) query.set(key, input[key]);
    }
    return `${path}?${query}`;
  }

  return (
    <div>
      <form className="archive-controls editorial-controls" action={path}>
        <label className="archive-search"><Search /><span className="sr-only">{labels.search}</span><input id="buscar" name="q" defaultValue={input.q} placeholder={labels.search} maxLength={100} /></label>
        {input.discipline ? <input type="hidden" name="discipline" value={input.discipline} /> : null}
        {input.series ? <input type="hidden" name="series" value={input.series} /> : null}
        <label><span className="sr-only">{labels.type}</span><select name="type" defaultValue={input.type ?? ""}><option value="">{labels.type} · {labels.all}</option>{["article", "essay", "guide", "caseStudy"].map((type, index) => <option value={type} key={type}>{labels.formats[index]}</option>)}</select></label>
        <label><span className="sr-only">{labels.time}</span><select name="time" defaultValue={input.time ?? ""}><option value="">{labels.time} · {labels.all}</option><option value="short">{labels.short}</option><option value="long">{labels.long}</option></select></label>
        <label><span className="sr-only">{labels.sort}</span><select name="sort" defaultValue={input.sort}><option value="recent">{labels.recent}</option><option value="short">{labels.shortest}</option></select></label>
        <button className="button primary" type="submit">{labels.search}</button>
      </form>
      {filtered ? <div className="archive-results-heading"><span>{input.discipline ? `${labels.discipline}: ${input.discipline}` : input.series ? `${labels.series}: ${input.series}` : ""}</span><Link href={path}>{labels.clear}</Link></div> : null}
      {feed.status === "unavailable" ? (
        <p className="archive-empty" role="status">{labels.unavailable}</p>
      ) : (
        <>
          <p className="archive-results-heading">{labels.total} · {feed.data.pagination.total}</p>
          {feed.data.items.length ? <div className="archive-article-grid">
            {feed.data.items.map((article) => {
              const href = `${path}/${article.slug}`;
              const date = article.publishedAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "America/Bogota" }).format(new Date(article.publishedAt)) : null;
              return <article className="archive-article" key={article.editionId}>
                <Link href={href} className="archive-article-image" aria-label={article.title}><Image src={articleArtwork(article).url} alt="" fill sizes="(max-width: 680px) 38vw, 13vw" unoptimized={Boolean(article.cover)} /></Link>
                <div className="archive-article-copy">
                  {article.disciplines.length ? <small><span />{article.disciplines.map(({ name }) => name).join(" · ")}</small> : null}
                  <h3><Link href={href}>{article.title}</Link></h3>
                  {article.excerpt ? <p>{article.excerpt}</p> : null}
                  <footer>{[date, article.readingMinutes ? `${article.readingMinutes} min` : null].filter(Boolean).join(" · ")}</footer>
                </div>
              </article>;
            })}
          </div> : <p className="archive-empty" role="status">{filtered || input.page > 1 ? labels.noResults : labels.empty}</p>}
          {feed.data.pagination.totalPages > 1 || input.page > 1 ? <nav className="archive-pagination editorial-pagination" aria-label={labels.page}>
            {input.page > 1 ? <Link href={pageHref(Math.min(input.page - 1, Math.max(1, feed.data.pagination.totalPages)))}>← {labels.previous}</Link> : null}
            <span>{labels.page} {input.page} / {Math.max(1, feed.data.pagination.totalPages)}</span>
            {input.page < feed.data.pagination.totalPages ? <Link href={pageHref(input.page + 1)}>{labels.next} <ArrowRight /></Link> : null}
          </nav> : null}
        </>
      )}
    </div>
  );
}
