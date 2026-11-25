import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { ArticleHeroActions, PrintArticleButton } from "@/components/article-actions";
import { HomeHeader } from "@/components/home-header";
import { ArrowRight, CheckSquare, Clock, Layers } from "@/components/icons";

type ArticlePageProps = { params: Promise<{ slug: string }> };

const sections = [
  ["introduccion", "Introducción"],
  ["atributos-de-calidad", "Qué son los atributos de calidad"],
  ["papel-arquitectura", "El papel de la arquitectura"],
  ["decisiones-tradeoffs", "Decisiones y trade-offs"],
  ["ejemplo-practico", "Un ejemplo práctico"],
  ["lecciones", "Lecciones y recomendaciones"],
  ["conclusiones", "Conclusiones"],
] as const;

const recommendations = [
  {
    title: "¿Cómo definir límites de contexto en un sistema en producción?",
    image: "/images/editorial/coastal-cliffs.png",
    minutes: "12 min",
  },
  {
    title: "Estrategias de testing en aplicaciones Rails grandes",
    image: "/images/editorial/modular-blocks.png",
    minutes: "18 min",
  },
  {
    title: "Agentes de IA en producción: patrones, riesgos y diseño",
    image: "/images/editorial/windswept-pine.png",
    minutes: "15 min",
  },
] as const;

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  await params;
  return {
    title: "Decisiones arquitectónicas y atributos de calidad — Villamoros Journal",
    description:
      "Cómo conectar el diseño de la arquitectura con las propiedades que realmente importan en producción.",
  };
}

export function generateStaticParams() {
  return [
    { slug: "decisiones-arquitectonicas-y-atributos-de-calidad" },
    { slug: "por-que-aprender-frameworks-no-es-suficiente" },
  ];
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  await params;

  return (
    <>
      <HomeHeader />
      <main className="article-page">
        <header className="article-hero">
          <Image
            src="/images/editorial/coastal-cliffs.png"
            alt="Acantilados mediterráneos iluminados al atardecer"
            fill
            loading="eager"
            fetchPriority="high"
            sizes="100vw"
          />
          <div className="article-hero-overlay" />
          <div className="article-hero-content page-shell">
            <div className="article-kicker"><span />Arquitectura de Software</div>
            <h1>Decisiones arquitectónicas<br />y atributos de calidad</h1>
            <p>Cómo conectar el diseño de la arquitectura con las propiedades que realmente importan en producción.</p>
            <div className="article-byline">
              <span className="author-avatar">JV</span>
              <span><strong>Juan Carlos Villamoros González</strong><small>15 nov, 2026 · 14 min de lectura</small></span>
            </div>
            <ArticleHeroActions />
          </div>
        </header>

        <div className="article-reading-layout page-shell">
          <aside className="article-toc">
            <div className="toc-sticky">
              <h2>En este artículo</h2>
              <ol>
                {sections.map(([id, title], index) => (
                  <li className={index === 0 ? "active" : ""} key={id}>
                    <a href={`#${id}`}><span>{index + 1}.</span>{title}</a>
                  </li>
                ))}
              </ol>
              <div className="article-resources" id="resources">
                <strong><span>↓</span> Recursos</strong>
                <small>Diagrama, checklist y plantilla ADR</small>
                <PrintArticleButton />
              </div>
            </div>
          </aside>

          <article className="article-body">
            <div className="article-summary"><CheckSquare /><p><strong>Resumen:</strong> Analizamos cómo las decisiones arquitectónicas influyen directamente en atributos de calidad como rendimiento, escalabilidad, seguridad y mantenibilidad, con criterios prácticos y un caso aplicado.</p></div>

            <section id="introduccion">
              <h2><span>1.</span> <em>Introducción</em></h2>
              <p>Toda arquitectura de software es, en esencia, una colección de decisiones. Algunas son evidentes —como elegir un estilo arquitectónico— y otras se toman de forma implícita —como la manera en que un componente se comunica o cómo se gestiona el estado—. Lo importante es que cada decisión tiene un impacto directo en los atributos de calidad del sistema.</p>
              <p>En este artículo exploramos esa relación, presentando un marco práctico para evaluar, documentar y validar decisiones arquitectónicas con base en los atributos de calidad más relevantes en entornos reales.</p>
            </section>

            <figure className="architecture-figure">
              <div className="architecture-flow">
                <strong>Decisiones<br />arquitectónicas</strong><ArrowRight />
                <span>Arquitectura<br />de software</span><ArrowRight />
                <strong>Atributos<br />de calidad</strong>
              </div>
              <div className="bridge-drawing" aria-hidden="true">
                <svg viewBox="0 0 560 150" role="img">
                  <path d="M20 125h520M45 120V80h470v40M70 80c20-55 70-55 90 0M160 80c20-55 70-55 90 0M250 80c20-55 70-55 90 0M340 80c20-55 70-55 90 0M430 80c20-55 60-55 75 0M95 120V80m90 40V80m90 40V80m90 40V80m90 40V80M30 75h500M52 67h456M75 58h410" />
                  <path d="M8 124c20-22 40-20 57 0m390 0c18-24 42-24 70 0M120 55l15-25 14 25m190 0 17-35 18 35" />
                </svg>
              </div>
              <ul className="quality-checks">
                <li><CheckSquare />Rendimiento</li>
                <li><span />Escalabilidad</li>
                <li><span />Seguridad</li>
                <li><CheckSquare />Disponibilidad</li>
                <li><CheckSquare />Mantenibilidad</li>
              </ul>
              <figcaption><strong>Figura 1.</strong> Relación entre decisiones arquitectónicas, arquitectura y atributos de calidad.</figcaption>
            </figure>

            <section id="atributos-de-calidad">
              <h2><span>2.</span> Qué son los <em>atributos de calidad</em></h2>
              <p>Los atributos de calidad —también llamados requisitos no funcionales— describen propiedades del sistema que determinan su comportamiento, su operación y la experiencia que ofrece a los usuarios y a otros sistemas.</p>
            </section>

            <section id="papel-arquitectura">
              <h2><span>3.</span> El papel de la <em>arquitectura</em></h2>
              <p>La arquitectura crea las condiciones para que esas cualidades puedan alcanzarse. No garantiza por sí sola un resultado, pero limita o amplía las opciones disponibles a medida que el producto evoluciona.</p>
              <blockquote>Una buena decisión arquitectónica hace explícito el compromiso que estamos dispuestos a asumir.</blockquote>
            </section>

            <section id="decisiones-tradeoffs"><h2><span>4.</span> Decisiones y <em>trade-offs</em></h2><p>Optimizar una cualidad suele afectar a otra. La velocidad de entrega, el aislamiento, el coste operativo y la complejidad deben evaluarse como parte del mismo sistema de decisiones.</p></section>
            <section id="ejemplo-practico"><h2><span>5.</span> Un ejemplo <em>práctico</em></h2><p>Antes de separar un módulo, conviene medir su frecuencia de cambio, sus dependencias y la necesidad real de escalarlo de manera independiente.</p></section>
            <section id="lecciones"><h2><span>6.</span> Lecciones y <em>recomendaciones</em></h2><p>Documenta el contexto, la decisión, las alternativas y las consecuencias. Luego valida que las métricas observadas correspondan con la intención original.</p></section>
            <section id="conclusiones"><h2><span>7.</span> <em>Conclusiones</em></h2><p>La arquitectura adquiere valor cuando conecta decisiones concretas con resultados verificables y permite que el sistema evolucione sin perder claridad.</p></section>
          </article>

          <aside className="article-sidebar">
            <div className="series-card">
              <div className="sidebar-title"><Layers />Serie</div>
              <div className="series-ident"><Image src="/images/editorial/coastal-cliffs.png" alt="" width={50} height={50} /><strong>Fundamentos de Arquitectura de Software</strong></div>
              <div className="series-progress"><span style={{ width: "66%" }} /></div>
              <small>Capítulo 4 de 6</small>
              <Link href="/es/series" className="series-link">Ver serie <ArrowRight /></Link>
            </div>

            <section className="related-disciplines">
              <h2><span />Disciplinas relacionadas</h2>
              <div><Link href="/es/disciplinas">Arquitectura de Software</Link><Link href="/es/disciplinas">Diseño de Sistemas</Link><Link href="/es/disciplinas">Calidad del Software</Link><Link href="/es/disciplinas">Ingeniería de Software</Link></div>
            </section>

            <section className="recommended-articles">
              <h2><span />Artículos recomendados</h2>
              {recommendations.map((item) => (
                <Link href="/es/articulos" key={item.title}>
                  <span className="recommended-image"><Image src={item.image} alt="" fill sizes="100px" /></span>
                  <span><strong>{item.title}</strong><small><Clock />{item.minutes}</small></span>
                </Link>
              ))}
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
