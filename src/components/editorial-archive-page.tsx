import Image from "next/image";
import Link from "next/link";

import type { ArchiveParams, ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { loadEditorialCatalog } from "@/modules/editorial/articles/editorial-catalog";
import { ArticleArchive } from "./article-archive";
import { HomeHeader } from "./home-header";
import { ArrowRight, Layers } from "./icons";

export type EditorialArchiveProps = { searchParams: Promise<ArchiveParams> };

export async function EditorialArchivePage({ locale, searchParams }: EditorialArchiveProps & { locale: ArticleLocale }) {
  const [params, catalog] = await Promise.all([searchParams, loadEditorialCatalog(locale)]);
  const es = locale === "es";
  const path = `/${locale}/articulos`;
  return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} className="archive-page" lang={locale}>
      <div className="archive-layout page-shell">
        <aside className="archive-rail">
          <section>
            <h2 className="eyebrow"><span />{es ? "Disciplinas" : "Disciplines"}</h2>
            <ul>{catalog?.disciplines.map(({ name, slug }) => <li key={slug}><Link href={`${path}?discipline=${slug}`}><span>{name}</span></Link></li>)}</ul>
          </section>
          <section>
            <h2 className="eyebrow"><span />{es ? "Series académicas" : "Academic series"}</h2>
            <ul className="archive-collections">{catalog?.series.map(({ name, slug }) => <li key={slug}><Link href={`${path}?series=${slug}`}><Layers /><span>{name}</span><ArrowRight /></Link></li>)}</ul>
          </section>
        </aside>
        <div className="archive-main">
          <header className="archive-intro">
            <div>
              <h1>{es ? "Archivo editorial" : "Editorial archive"}</h1>
              <p>{es ? "Ensayos, artículos y reflexiones sobre ingeniería de software, arquitectura e inteligencia artificial." : "Essays and articles on software engineering, architecture and artificial intelligence."}</p>
            </div>
            <div className="archive-intro-image"><Image src="/images/editorial/ruins.webp" alt="" fill sizes="(max-width: 900px) 100vw, 38vw" /></div>
          </header>
          <ArticleArchive locale={locale} params={params} />
        </div>
      </div>
    </main>
  </>;
}
