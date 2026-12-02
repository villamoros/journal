import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadCatalogSection } from "@/modules/editorial/articles/editorial-catalog";
import { catalogArtwork } from "@/modules/editorial/articles/editorial-artwork";
import { HomeHeader } from "./home-header";
import { ArrowRight, ArrowUpRight } from "./icons";

type Catalog = Awaited<ReturnType<typeof loadCatalogSection>>;

function EditorialSeries({ locale, catalog }: { locale: ArticleLocale; catalog: Catalog }) {
  const es = locale === "es";
  const prefix = `/${locale}`;
  const [featured, ...others] = catalog.entries;
  const available = catalog.status === "available";
  const archiveHref = (slug: string) => `${prefix}/articulos?${new URLSearchParams({ series: slug })}`;
  return <>
    <HomeHeader />
    <main className="page-shell journal-series" lang={locale}>
      <header className="journal-series-intro">
        <h1>{es ? "Series" : "Academic"} <em>{es ? "académicas" : "series"}</em></h1>
        <p>{es ? "Colecciones que desarrollan un tema en orden de lectura, de los fundamentos a la práctica." : "Collections that develop a topic in reading order, from foundations to practice."}</p>
      </header>
      <section className="journal-series-feature">
        <div className="journal-series-picture"><Image src={featured?.coverAsset?.url ?? catalogArtwork(featured?.slug ?? "systems-engineering", featured?.name)} alt="" fill
          sizes="(max-width: 720px) 100vw, 48vw" unoptimized={Boolean(featured?.coverAsset)} /></div>
        <div className="journal-series-summary">
          <span className="eyebrow"><span />{featured ? es ? "Serie destacada" : "Featured series" : es ? "Colecciones del Journal" : "Journal collections"}</span>
          <h2>{featured?.name ?? (available
            ? es ? "Las primeras series están en preparación" : "The first series are in preparation"
            : es ? "El catálogo no está disponible" : "The catalog is unavailable")}</h2>
          {(featured?.description || !featured) && <p>{featured?.description ?? (available
            ? es ? "Cada serie reúne artículos que puedes seguir a tu ritmo, en el orden en que se desarrollan las ideas." : "Each series brings together articles you can follow at your own pace, in the order the ideas build."
            : es ? "Puedes volver a cargar esta página o consultar el archivo editorial." : "You can reload this page or visit the editorial archive.")}</p>}
          <div className="journal-series-actions">
            <Link className="button primary" href={featured ? archiveHref(featured.slug) : `${prefix}/articulos`}>
              {featured ? es ? "Ver artículos de la serie" : "Browse series articles" : es ? "Explorar el archivo" : "Explore the archive"} <ArrowUpRight />
            </Link>
            {!featured && (available
              ? <Link className="button secondary" href={`${prefix}/disciplinas`}>{es ? "Ver disciplinas" : "Browse disciplines"}</Link>
              : <a className="button secondary" href={`${prefix}/series`}>{es ? "Reintentar" : "Try again"}</a>)}
          </div>
        </div>
      </section>
      {others.length > 0 && <div className="journal-series-grid">
        {others.map(({ slug, name, description, coverAsset }) => <article key={slug}>
          <div className="journal-series-picture"><Image src={coverAsset?.url ?? catalogArtwork(slug, name)} alt="" fill
            sizes="(max-width: 720px) 100vw, 33vw" unoptimized={Boolean(coverAsset)} /></div>
          <div className="journal-series-summary"><h2><Link href={archiveHref(slug)}>{name}</Link></h2>{description && <p>{description}</p>}
            <Link className="journal-series-card-link" href={archiveHref(slug)}>{es ? "Ver artículos" : "Browse articles"} <ArrowRight /></Link></div>
        </article>)}
      </div>}
    </main>
  </>;
}

export async function EditorialCatalogPage({ locale, kind }: { locale: ArticleLocale; kind: "disciplines" | "series" }) {
  await connection();
  const catalog = await loadCatalogSection(locale, kind);
  const es = locale === "es";
  if (kind === "series") return <EditorialSeries locale={locale} catalog={catalog} />;
  const { entries } = catalog;
  return <>
    <HomeHeader />
    <main className="disciplines-page" lang={locale}>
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
                <Image src={coverAsset?.url ?? catalogArtwork(slug, name)} alt="" fill sizes="(max-width: 620px) 100vw, 33vw" unoptimized={Boolean(coverAsset)} />
              </Link>
              <div className="discipline-card-body">
                <div className="discipline-card-heading"><span>{String(index + 1).padStart(2, "0")} /</span><h2><Link href={href}>{name}</Link></h2></div>
                {description ? <p>{description}</p> : null}
                <footer><Link href={href}>{es ? "Explorar artículos" : "Explore articles"} <ArrowRight /></Link></footer>
              </div>
            </article>;
          })}
        </div> : <p className="archive-empty" role="status">{catalog.status === "available"
          ? es ? "Todavía no hay colecciones publicadas en esta sección." : "There are no published collections in this section yet."
          : es ? "El catálogo no está disponible en este momento." : "The catalog is currently unavailable."}</p>}
      </div>
    </main>
  </>;
}
