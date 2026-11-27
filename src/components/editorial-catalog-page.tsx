import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialCatalog } from "@/modules/editorial/articles/editorial-catalog";
import { HomeHeader } from "./home-header";
import { ArrowRight } from "./icons";

export async function EditorialCatalogPage({ locale, kind }: { locale: ArticleLocale; kind: "disciplines" | "series" }) {
  await connection();
  const catalog = await loadEditorialCatalog(locale);
  const es = locale === "es";
  const isSeries = kind === "series";
  const entries = catalog?.[kind] ?? [];
  const heading = isSeries ? es ? "Series académicas" : "Academic series" : es ? "Explora por disciplinas" : "Explore by discipline";
  return <>
    <HomeHeader />
    <main className="disciplines-page" lang={locale}>
      <div className="disciplines-shell page-shell">
        <header className="disciplines-intro">
          <h1>{heading}</h1>
          <p>{isSeries
            ? es ? "Colecciones de artículos organizadas para construir conocimiento paso a paso." : "Article collections structured to build knowledge step by step."
            : es ? "Áreas de conocimiento que organizan el contenido del Journal." : "The fields of knowledge that organize the Journal."}</p>
        </header>
        {entries.length ? <div className="disciplines-grid">
          {entries.map(({ slug, name, description, coverAsset }, index) => {
            const href = `/${locale}/articulos?${isSeries ? "series" : "discipline"}=${slug}`;
            return <article className="discipline-card" key={slug}>
              <Link href={href} className="discipline-card-image" aria-label={name}>
                <Image src={coverAsset?.url ?? "/images/editorial/coastal-cliffs.png"} alt="" fill sizes="(max-width: 620px) 100vw, 33vw" unoptimized={Boolean(coverAsset)} />
              </Link>
              <div className="discipline-card-body">
                <div className="discipline-card-heading"><span>{String(index + 1).padStart(2, "0")} /</span><h2><Link href={href}>{name}</Link></h2></div>
                {description ? <p>{description}</p> : null}
                <footer><Link href={href}>{es ? "Explorar artículos" : "Explore articles"} <ArrowRight /></Link></footer>
              </div>
            </article>;
          })}
        </div> : <p className="archive-empty" role="status">{catalog
          ? es ? "Todavía no hay colecciones publicadas en esta sección." : "There are no published collections in this section yet."
          : es ? "El catálogo no está disponible en este momento." : "The catalog is currently unavailable."}</p>}
      </div>
    </main>
  </>;
}
