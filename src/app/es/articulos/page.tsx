import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { ArticleArchive } from "@/components/article-archive";
import { HomeHeader } from "@/components/home-header";
import { ArrowRight, Layers } from "@/components/icons";
import { NewsletterCard } from "@/components/newsletter-card";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";

export const metadata: Metadata = {
  title: "Archivo editorial — Villamoros Journal",
  description: "Ensayos, artículos y reflexiones sobre ingeniería de software, arquitectura, inteligencia artificial y sistemas complejos.",
};

const disciplines = [
  ["Arquitectura de Software", "42", "#cf4a2c"],
  ["Ingeniería de Software", "38", "#2769ad"],
  ["Inteligencia Artificial", "26", "#c69222"],
  ["Ingeniería de Sistemas", "19", "#8f5997"],
  ["Estrategia Tecnológica", "14", "#dc7c93"],
  ["Diseño de Productos", "11", "#278b8a"],
] as const;

const collections = ["Fundamentos", "Arquitectura en la Práctica", "IA & Ingeniería", "Estrategia y Tecnología"] as const;

const disciplineNames: Record<string, string> = {
  "arquitectura-de-software": "Arquitectura de Software",
  "ingenieria-de-software": "Ingeniería de Software",
  "inteligencia-artificial": "Inteligencia Artificial",
  "ingenieria-de-sistemas": "Ingeniería de Sistemas",
  "estrategia-tecnologica": "Estrategia Tecnológica",
};

type ArticlesPageProps = { searchParams: Promise<{ disciplina?: string }> };

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const [{ disciplina }, feed] = await Promise.all([searchParams, loadEditorialFeed("es")]);
  const initialDiscipline = disciplina ? disciplineNames[disciplina] ?? "Todas" : "Todas";

  return (
    <>
      <HomeHeader />
      <main className="archive-page" id="archive-top">
        <div className="side-index archive-side-index" aria-hidden="true"><span>02 / Archive</span><i /></div>
        <div className="archive-layout page-shell">
          <aside className="archive-rail">
            <section>
              <div className="eyebrow"><span />Disciplinas</div>
              <ul>
                {disciplines.map(([name, count, color]) => <li key={name} style={{ "--discipline-color": color } as React.CSSProperties}><Link href="/es/disciplinas"><i /><span>{name}</span><small>({count})</small></Link></li>)}
              </ul>
            </section>
            <section>
              <div className="eyebrow"><span />Series / Colecciones</div>
              <ul className="archive-collections">
                {collections.map((collection) => <li key={collection}><Link href="/es/series"><Layers /><span>{collection}</span><ArrowRight /></Link></li>)}
              </ul>
            </section>
            <NewsletterCard />
          </aside>

          <div className="archive-main">
            <header className="archive-intro">
              <div>
                <div className="eyebrow"><span />02 / Artículos</div>
                <h1>Archivo editorial</h1>
                <p>Ensayos, artículos y reflexiones sobre ingeniería de software, arquitectura, inteligencia artificial y el diseño de sistemas complejos.</p>
                <em>Escritura bilingüe (ES / EN) sobre tecnología, sistemas y pensamiento estratégico.</em>
              </div>
              <div className="archive-intro-image"><Image src="/images/editorial/coastal-cliffs.png" alt="Acantilados mediterráneos frente al mar" fill loading="eager" fetchPriority="high" sizes="(max-width: 900px) 100vw, 38vw" /></div>
            </header>
            <ArticleArchive initialDiscipline={initialDiscipline} articles={feed.items} locale="es" source={feed.source} />
          </div>
        </div>
      </main>
      <footer className="archive-footer page-shell">
        <Link href="/" className="brand archive-footer-brand" aria-label="Villamoros Journal, inicio"><span className="brand-mark"><i>JV</i><b /></span><span className="brand-copy"><strong>Villamoros Journal</strong><small>Engineering · Systems · Technology</small></span></Link>
        <nav aria-label="Navegación del pie"><Link href="/es/articulos">Artículos</Link><Link href="/es/disciplinas">Disciplinas</Link><Link href="/es/series">Series</Link><Link href="/es/comunidad">Comunidad</Link></nav>
        <span>Ideas, sistemas y tecnología · villamoros.tech ↗</span>
      </footer>
    </>
  );
}
