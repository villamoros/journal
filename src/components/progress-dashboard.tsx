"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ArrowRight, Book, Calendar, Clock, More } from "./icons";

type ReadingStatus = "En curso" | "Terminados" | "Guardados";
type Reading = {
  title: string;
  discipline: string;
  context?: string;
  progress: number;
  remaining: number;
  image: string;
  status: ReadingStatus;
};

const readings: readonly Reading[] = [
  { title: "Decisiones arquitectónicas y atributos de calidad", discipline: "Arquitectura de Software", context: "Serie", progress: 64, remaining: 12, image: "/images/editorial/coastal-cliffs.png", status: "En curso" },
  { title: "Estrategias de testing en aplicaciones Rails grandes", discipline: "Ingeniería de Software", progress: 32, remaining: 24, image: "/images/editorial/modular-blocks.png", status: "En curso" },
  { title: "Agentes de IA en producción: patrones, riesgos y diseño", discipline: "Inteligencia Artificial", progress: 87, remaining: 6, image: "/images/editorial/windswept-pine.png", status: "En curso" },
  { title: "Validación de ideas: ¿qué tan temprano es “demasiado temprano”?", discipline: "Diseño de Productos", progress: 51, remaining: 18, image: "/images/editorial/coastal-cliffs.png", status: "En curso" },
  { title: "Fundamentos de arquitectura evolutiva", discipline: "Arquitectura de Software", progress: 100, remaining: 0, image: "/images/editorial/windswept-pine.png", status: "Terminados" },
  { title: "Principios de diseño para sistemas distribuidos", discipline: "Ingeniería de Sistemas", progress: 100, remaining: 0, image: "/images/editorial/modular-blocks.png", status: "Terminados" },
  { title: "Cómo documentar decisiones con ADR", discipline: "Arquitectura de Software", progress: 0, remaining: 10, image: "/images/editorial/coastal-cliffs.png", status: "Guardados" },
  { title: "Patrones de evaluación para agentes de IA", discipline: "Inteligencia Artificial", progress: 0, remaining: 16, image: "/images/editorial/windswept-pine.png", status: "Guardados" },
] as const;

const filters = [["En curso", 4], ["Terminados", 18], ["Guardados", 24], ["Todos", 46]] as const;

export function ProgressDashboard() {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("En curso");
  const visibleReadings = useMemo(() => filter === "Todos" ? readings : readings.filter((reading) => reading.status === filter), [filter]);

  return (
    <div className="progress-dashboard">
      <header className="progress-heading">
        <div className="eyebrow"><span />Mi espacio / Progreso de lectura</div>
        <h1>Progreso de <em>Lectura</em></h1>
        <p>Continúa tus lecturas, revisa tu avance y retoma donde lo dejaste.</p>
      </header>

      <div className="progress-filters" aria-label="Filtrar lecturas">
        {filters.map(([label, count]) => <button key={label} type="button" className={filter === label ? "active" : ""} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label} ({count})</button>)}
      </div>

      <div className="progress-columns">
        <section className="reading-list" aria-label={`Lecturas: ${filter}`}>
          {visibleReadings.map((reading) => (
            <article className="reading-row" key={reading.title}>
              <div className="reading-row-image"><Image src={reading.image} alt="" fill sizes="(max-width: 700px) 100vw, 16vw" /></div>
              <div className="reading-row-copy">
                <button className="reading-more" type="button" aria-label={`Más opciones para ${reading.title}`}><More /></button>
                <small>{reading.discipline}{reading.context ? ` · ${reading.context}` : ""}</small>
                <h2>{reading.title}</h2>
                <div className="reading-row-progress"><span><i style={{ width: `${reading.progress}%` }} /></span><b>{reading.progress} %</b></div>
                <footer><span><Clock />{reading.progress === 100 ? "Completado" : `~ ${reading.remaining} min restantes`}</span><Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad">{reading.progress === 100 ? "Volver a leer" : reading.progress === 0 ? "Comenzar" : "Continuar"} <ArrowRight /></Link></footer>
              </div>
            </article>
          ))}
        </section>

        <aside className="progress-side-column">
          <section className="library-panel overall-progress progress-overview">
            <h2><span />Tu avance general</h2>
            <div className="overall-progress-content"><div className="progress-ring"><strong>72 %</strong><small>Avance total</small></div><ul><li><i className="complete" /><span>Terminados</span><b>18</b></li><li><i className="ongoing" /><span>En curso</span><b>4</b></li><li><i /><span>Guardados</span><b>24</b></li></ul></div>
          </section>

          <section className="library-panel reading-activity">
            <h2><span />Actividad de lectura</h2>
            <div className="activity-content"><div className="activity-chart" aria-label="Actividad semanal: lunes a domingo"><i style={{ height: "38%" }} /><i style={{ height: "67%" }} /><i style={{ height: "42%" }} /><i style={{ height: "51%" }} /><i style={{ height: "58%" }} /><i style={{ height: "82%" }} /><i className="today" style={{ height: "96%" }} /><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div><strong>5 h 24 min</strong><small>esta semana</small><b>↗ +27 %</b><span>vs. semana anterior</span></div></div>
          </section>

          <section className="library-panel reading-goals">
            <h2><span />Metas de lectura</h2>
            <div><Book /><span><strong>Completar la serie<br />Fundamentos de Arquitectura</strong><i><b style={{ width: "50%" }} /></i></span><small>3 de 6 capítulos</small></div>
            <div><Calendar /><span><strong>Leer 5 artículos esta semana</strong><i><b style={{ width: "100%" }} /></i></span><small>5 / 5 ✓</small></div>
            <div><Clock /><span><strong>Acumular 20 horas este mes</strong><i><b style={{ width: "60%" }} /></i></span><small>12 h / 20 h</small></div>
          </section>

          <section className="progress-recommendation">
            <div className="eyebrow light"><span />Recomendado para ti</div>
            <h2>Siguiente en tu ruta</h2>
            <p>Continúa con el Capítulo 5 de la serie Fundamentos de Arquitectura de Software.</p>
            <Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad">Ir al capítulo 5 <ArrowRight /></Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
