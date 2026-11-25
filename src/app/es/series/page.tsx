import type { Metadata } from "next";

import { HomeHeader } from "@/components/home-header";
import { SeriesCatalog } from "@/components/series-catalog";

export const metadata: Metadata = {
  title: "Series académicas — Villamoros Journal",
  description: "Colecciones de artículos organizadas en volúmenes y capítulos para construir conocimiento de forma progresiva.",
};

export default function SeriesPage() {
  return (
    <>
      <HomeHeader />
      <main className="series-page">
        <div className="side-index series-side-index" aria-hidden="true"><span>04 / Series</span><i /></div>
        <div className="series-shell page-shell">
          <header className="series-intro">
            <div>
              <div className="eyebrow"><span />04 / Series</div>
              <h1>Series <em>académicas</em></h1>
            </div>
            <p>Colecciones de artículos que profundizan en un tema, organizadas en volúmenes y capítulos. Un recorrido estructurado para construir conocimiento de forma progresiva.</p>
          </header>
          <SeriesCatalog />
        </div>
      </main>
    </>
  );
}
