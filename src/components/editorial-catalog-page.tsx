import { EditorialImage } from "./editorial-image";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadCatalogSection } from "@/modules/editorial/articles/editorial-catalog";
import { catalogArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { seriesPath } from "@/modules/editorial/articles/editorial-series";
import { journalPathAlternates } from "@/shared/config/site-url";
import { HomeHeader } from "./home-header";
import { ArrowRight, ArrowUpRight } from "./icons";

type Catalog = Awaited<ReturnType<typeof loadCatalogSection>>;
export type CatalogPageProps = { searchParams: Promise<{ page?: string | string[] }> };
const pageSize = 12;

export function catalogPageNumber(value?: string | string[]) {
  return typeof value === "string" && /^\d{1,4}$/.test(value) ? Math.max(1, Number(value)) : 1;
}

export function catalogMetadata(locale: ArticleLocale, title: string, path: string, value?: string | string[]) {
  const page = catalogPageNumber(value);
  return { title: `${title} — Villamoros Journal`,
    alternates: journalPathAlternates(locale, page > 1 ? `${path}?page=${page}` : path, page === 1) };
}

function CatalogPagination({ locale, path, page, totalPages }: { locale: ArticleLocale; path: string; page: number; totalPages: number }) {
  if (totalPages < 2) return null;
  const es = locale === "es";
  const href = (number: number) => number === 1 ? path : `${path}?page=${number}`;
  return <nav className="series-pagination" aria-label={es ? "Paginación del catálogo" : "Catalog pagination"}>
    {page > 1 && <Link className="button secondary" href={href(page - 1)}>{es ? "Anterior" : "Previous"}</Link>}
    <span>{es ? "Página" : "Page"} {page} / {totalPages}</span>
    {page < totalPages && <Link className="button secondary" href={href(page + 1)}>{es ? "Siguiente" : "Next"}</Link>}
  </nav>;
}

function EditorialSeries({ locale, catalog, page, totalPages }: { locale: ArticleLocale; catalog: Catalog; page: number; totalPages: number }) {
  const es = locale === "es";
  const prefix = `/${locale}`;
  const featured = page === 1 ? catalog.entries[0] : undefined;
  const others = featured ? catalog.entries.slice(1) : catalog.entries;
  const available = catalog.status === "available";
  return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} className="page-shell journal-series" lang={locale}>
      <header className="journal-series-intro">
        <h1>{es ? "Series" : "Academic"} <em>{es ? "académicas" : "series"}</em></h1>
        <p>{es ? "Colecciones que desarrollan un tema en orden de lectura, de los fundamentos a la práctica." : "Collections that develop a topic in reading order, from foundations to practice."}</p>
      </header>
      {(featured || page === 1) && <section className="journal-series-feature">
        <div className="journal-series-picture"><EditorialImage src={featured?.coverAsset?.url ?? catalogArtwork(featured?.slug ?? "systems-engineering", featured?.name)} alt="" fill
          sizes="(max-width: 720px) 100vw, 48vw" /></div>
        <div className="journal-series-summary">
          <span className="eyebrow"><span />{featured ? es ? "Serie destacada" : "Featured series" : es ? "Colecciones del Journal" : "Journal collections"}</span>
          <h2>{featured?.name ?? (available
            ? es ? "Las primeras series están en preparación" : "The first series are in preparation"
            : es ? "El catálogo no está disponible" : "The catalog is unavailable")}</h2>
          {(featured?.description || !featured) && <p>{featured?.description ?? (available
            ? es ? "Cada serie reúne artículos que puedes seguir a tu ritmo, en el orden en que se desarrollan las ideas." : "Each series brings together articles you can follow at your own pace, in the order the ideas build."
            : es ? "Puedes volver a cargar esta página o consultar el archivo editorial." : "You can reload this page or visit the editorial archive.")}</p>}
          <div className="journal-series-actions">
            <Link className="button primary" href={featured ? seriesPath(locale, featured.slug) : `${prefix}/articulos`}>
              {featured ? es ? "Explorar serie" : "Explore series" : es ? "Explorar el archivo" : "Explore the archive"} <ArrowUpRight />
            </Link>
            {!featured && (available
              ? <Link className="button secondary" href={`${prefix}/disciplinas`}>{es ? "Ver disciplinas" : "Browse disciplines"}</Link>
              : <a className="button secondary" href={`${prefix}/series`}>{es ? "Reintentar" : "Try again"}</a>)}
          </div>
        </div>
      </section>}
      {others.length > 0 && <div className="journal-series-grid">
        {others.map(({ slug, name, description, coverAsset }) => <article key={slug}>
          <div className="journal-series-picture"><EditorialImage src={coverAsset?.url ?? catalogArtwork(slug, name)} alt="" fill
            sizes="(max-width: 720px) 100vw, 33vw" /></div>
          <div className="journal-series-summary"><h2><Link href={seriesPath(locale, slug)}>{name}</Link></h2>{description && <p>{description}</p>}
            <Link className="journal-series-card-link" href={seriesPath(locale, slug)}>{es ? "Explorar serie" : "Explore series"} <ArrowRight /></Link></div>
        </article>)}
      </div>}
      <CatalogPagination locale={locale} path={`${prefix}/series`} page={page} totalPages={totalPages} />
    </main>
  </>;
}

export async function EditorialCatalogPage({ locale, kind, searchParams }: CatalogPageProps & { locale: ArticleLocale; kind: "disciplines" | "series" }) {
  await connection();
  const [catalog, params] = await Promise.all([loadCatalogSection(locale, kind), searchParams]);
  const totalPages = Math.max(1, Math.ceil(catalog.entries.length / pageSize));
  const page = catalog.status === "available" ? catalogPageNumber(params.page) : 1;
  if (page > totalPages) notFound();
  const offset = (page - 1) * pageSize;
  const entries = catalog.entries.slice(offset, offset + pageSize);
  const es = locale === "es";
  if (kind === "series") return <EditorialSeries locale={locale} catalog={{ ...catalog, entries }} page={page} totalPages={totalPages} />;
  return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} className="disciplines-page" lang={locale}>
      <div className="disciplines-shell page-shell">
        <header className="disciplines-intro">
          <h1>{es ? "Explora por disciplinas" : "Explore by discipline"}</h1>
          <p>{es ? "Áreas de conocimiento que organizan el contenido del Journal." : "The fields of knowledge that organize the Journal."}</p>
        </header>
        {entries.length ? <div className="disciplines-grid">
          {entries.map(({ slug, name, description, coverAsset }, index) => {
            const href = `/${locale}/articulos?discipline=${slug}`;
            return <article className="discipline-card" key={slug}>
              <Link href={href} className="discipline-card-image" aria-label={name}>
                <EditorialImage src={coverAsset?.url ?? catalogArtwork(slug, name)} alt="" fill sizes="(max-width: 620px) 100vw, 33vw" />
              </Link>
              <div className="discipline-card-body">
                <div className="discipline-card-heading"><span>{String(offset + index + 1).padStart(2, "0")} /</span><h2><Link href={href}>{name}</Link></h2></div>
                {description ? <p>{description}</p> : null}
                <footer><Link href={href}>{es ? "Explorar artículos" : "Explore articles"} <ArrowRight /></Link></footer>
              </div>
            </article>;
          })}
        </div> : <p className="archive-empty" role="status">{catalog.status === "available"
          ? es ? "Todavía no hay colecciones publicadas en esta sección." : "There are no published collections in this section yet."
          : es ? "El catálogo no está disponible en este momento." : "The catalog is currently unavailable."}</p>}
        <CatalogPagination locale={locale} path={`/${locale}/disciplinas`} page={page} totalPages={totalPages} />
      </div>
    </main>
  </>;
}
