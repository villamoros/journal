"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ArrowRight, ArrowUpRight, Book, Clock, Layers } from "./icons";

const categories = ["Todas las series", "Arquitectura de Software", "Ingeniería de Software", "IA", "Productos", "Sistemas", "Estrategia"] as const;

const series = [
  { number: "02", title: "Ingeniería de Software en la práctica", description: "Principios, herramientas y experiencias para construir software sostenible, seguro y de alta calidad.", category: "Ingeniería de Software", volumes: "Volumen I–II", chapters: 8, duration: 200, durationLabel: "~ 3 h 20 min", image: "/images/editorial/modular-blocks.png", position: "center" },
  { number: "03", title: "Sistemas de IA aplicada", description: "Fundamentos y patrones para diseñar, evaluar e integrar sistemas de inteligencia artificial en productos reales.", category: "IA", volumes: "Volumen I", chapters: 6, duration: 160, durationLabel: "~ 2 h 40 min", image: "/images/editorial/windswept-pine.png", position: "center" },
  { number: "04", title: "Diseño de Productos Digitales", description: "Conceptos, métodos y decisiones para diseñar productos útiles, viables y centrados en las personas.", category: "Productos", volumes: "Volumen I", chapters: 5, duration: 110, durationLabel: "~ 1 h 50 min", image: "/images/editorial/coastal-cliffs.png", position: "left center" },
  { number: "05", title: "Pensamiento sistémico para ingenieros", description: "Modelos mentales y herramientas para comprender relaciones, límites, retroalimentación y complejidad.", category: "Sistemas", volumes: "Volumen I", chapters: 7, duration: 175, durationLabel: "~ 2 h 55 min", image: "/images/editorial/windswept-pine.png", position: "center 30%" },
  { number: "06", title: "Estrategia y decisiones tecnológicas", description: "Marcos para conectar arquitectura, inversión y liderazgo técnico con los objetivos de una organización.", category: "Estrategia", volumes: "Volumen I–II", chapters: 9, duration: 230, durationLabel: "~ 3 h 50 min", image: "/images/editorial/coastal-cliffs.png", position: "right center" },
  { number: "07", title: "Patrones de arquitectura evolutiva", description: "Cómo diseñar sistemas capaces de cambiar sin perder claridad, estabilidad ni control operativo.", category: "Arquitectura de Software", volumes: "Volumen I", chapters: 6, duration: 145, durationLabel: "~ 2 h 25 min", image: "/images/editorial/modular-blocks.png", position: "right center" },
] as const;

const englishSeries = [
  { title: "Software Engineering in Practice", description: "Principles, tools and field experience for building sustainable, secure and high-quality software." },
  { title: "Applied AI Systems", description: "Foundations and patterns for designing, evaluating and integrating artificial intelligence into real products." },
  { title: "Digital Product Design", description: "Concepts, methods and decisions for useful, viable and human-centered products." },
  { title: "Systems Thinking for Engineers", description: "Mental models and tools for understanding relationships, boundaries, feedback and complexity." },
  { title: "Technology Strategy and Decisions", description: "Frameworks connecting architecture, investment and technical leadership with organizational goals." },
  { title: "Evolutionary Architecture Patterns", description: "How to design systems that can change without losing clarity, stability or operational control." },
] as const;

export function SeriesCatalog({ locale = "es" }: { locale?: "es" | "en" }) {
  const [category, setCategory] = useState<(typeof categories)[number]>("Todas las series");
  const [sort, setSort] = useState("Recientes");

  const visibleSeries = useMemo(() => {
    const matching = category === "Todas las series" ? series.slice(0, 3) : series.filter((item) => item.category === category);
    return sort === "Duración" ? matching.toSorted((first, second) => first.duration - second.duration) : matching;
  }, [category, sort]);

  return (
    <>
      <div className="series-controls">
        <div className="series-category-list" aria-label="Filtrar series por disciplina">
          {categories.map((item) => <button type="button" key={item} className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>{locale === "en" ? ({ "Todas las series": "All series", "Arquitectura de Software": "Software Architecture", "Ingeniería de Software": "Software Engineering", "IA": "AI", "Productos": "Products", "Sistemas": "Systems", "Estrategia": "Strategy" } as Record<string,string>)[item] : item}</button>)}
        </div>
        <label className="series-sort"><span>{locale === "es" ? "Ordenar:" : "Sort:"}</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label={locale === "es" ? "Ordenar series" : "Sort series"}><option value="Recientes">{locale === "es" ? "Recientes" : "Recent"}</option><option value="Duración">{locale === "es" ? "Duración" : "Duration"}</option></select></label>
      </div>

      <article className="featured-series">
        <div className="featured-series-image"><Image src="/images/editorial/coastal-cliffs.png" alt="Acantilados mediterráneos de la serie Fundamentos de Arquitectura" fill loading="eager" fetchPriority="high" sizes="(max-width: 760px) 100vw, 51vw" /></div>
        <div className="featured-series-copy">
          <span className="featured-series-pin" aria-hidden="true" />
          <small>{locale === "es" ? "Serie destacada" : "Featured series"}</small>
          <h2>{locale === "es" ? <>Fundamentos de<br />Arquitectura de Software</> : <>Foundations of<br />Software Architecture</>}</h2>
          <p>{locale === "es" ? "Una colección completa sobre los principios, conceptos y decisiones que sustentan la arquitectura de software moderna." : "A complete collection about the principles, concepts and decisions behind modern software architecture."}</p>
          <footer>
            <div className="series-meta"><span><Layers />{locale === "es" ? "Volumen I–III" : "Volumes I–III"}</span><span><Book />12 {locale === "es" ? "capítulos" : "chapters"}</span><span><Clock />~ 4 h 30 min</span></div>
            <Link href={`/${locale}/articulos/decisiones-arquitectonicas-y-atributos-de-calidad`} className="button primary">{locale === "es" ? "Explorar serie" : "Explore series"} <ArrowUpRight /></Link>
          </footer>
        </div>
      </article>

      {visibleSeries.length ? (
        <section className="series-grid" aria-label={`Series de ${category}`}>
          {visibleSeries.map((item) => {
            const translated = locale === "en" ? englishSeries[series.indexOf(item)] : null;
            return (
            <article className="series-card-item" key={item.title}>
              <Link className="series-card-image" href={`/${locale}/articulos/decisiones-arquitectonicas-y-atributos-de-calidad`}><Image src={item.image} alt="" fill sizes="(max-width: 680px) 100vw, 33vw" style={{ objectPosition: item.position }} /></Link>
              <div className="series-card-copy">
                <h3><span>{item.number} /</span><Link href={`/${locale}/articulos/decisiones-arquitectonicas-y-atributos-de-calidad`}>{translated?.title ?? item.title}</Link></h3>
                <p>{translated?.description ?? item.description}</p>
                <footer><div className="series-meta"><span><Layers />{item.volumes}</span><span><Book />{item.chapters} {locale === "es" ? "capítulos" : "chapters"}</span><span><Clock />{item.durationLabel}</span></div><Link href={`/${locale}/articulos/decisiones-arquitectonicas-y-atributos-de-calidad`} aria-label={`${locale === "es" ? "Explorar" : "Explore"} ${translated?.title ?? item.title}`}><ArrowRight /></Link></footer>
              </div>
            </article>
          )})}
        </section>
      ) : <div className="series-empty"><h2>{locale === "es" ? "Más series en preparación" : "More series in preparation"}</h2><p>{locale === "es" ? "Estamos organizando nuevas colecciones para esta disciplina." : "We are organizing new collections for this discipline."}</p></div>}
    </>
  );
}
