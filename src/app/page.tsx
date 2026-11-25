import Image from "next/image";
import Link from "next/link";

import { HomeHeader } from "@/components/home-header";
import { ArrowRight, ArrowUpRight, Bookmark, Envelope } from "@/components/icons";
import { NewsletterCard } from "@/components/newsletter-card";

const articles = [
  {
    discipline: "Arquitectura de Software",
    title: "Los errores arquitectónicos que descubres cuando una aplicación crece",
    date: "14 nov 2026",
    minutes: "8 min",
    image: "/images/editorial/windswept-pine.png",
    alt: "Pino mediterráneo sobre colinas azules",
  },
  {
    discipline: "Ingeniería de Software",
    title: "Diagramas de arquitectura que ayudan a pensar, no solo a documentar",
    date: "10 nov 2026",
    minutes: "12 min",
    image: "/images/editorial/modular-blocks.png",
    alt: "Bloques arquitectónicos conectados",
  },
  {
    discipline: "Inteligencia Artificial",
    title: "Agentes de IA en producción: patrones, riesgos y decisiones de diseño",
    date: "05 nov 2026",
    minutes: "15 min",
    image: "/images/editorial/coastal-cliffs.png",
    alt: "Acantilados mediterráneos junto al mar",
  },
] as const;

const disciplines = [
  ["01", "Arquitectura de Software", "#cf4a2c"],
  ["02", "Ingeniería de Software", "#2769ad"],
  ["03", "Inteligencia Artificial", "#c69222"],
  ["04", "Diseño de Productos", "#278b8a"],
  ["05", "Ingeniería de Sistemas", "#8f5997"],
  ["06", "Estrategia Tecnológica", "#dc7c93"],
] as const;

export default function HomePage() {
  return (
    <>
      <HomeHeader />
      <main>
        <div className="side-index" aria-hidden="true"><span>00 / Journal</span><i /></div>

        <section className="hero page-shell" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow"><span />00 / Villamoros Journal</div>
            <h1 id="hero-title">Ideas, sistemas y decisiones que construyen <em>software.</em></h1>
            <p>Ensayos, fundamentos y experiencias sobre ingeniería de software, arquitectura de sistemas, inteligencia artificial y pensamiento tecnológico.</p>
            <div className="hero-actions">
              <Link href="/es/articulos" className="button primary">Explorar artículos <ArrowUpRight /></Link>
              <a href="#newsletter-heading" className="button secondary"><Envelope />Suscribirme al newsletter</a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-frame">
              <Image src="/images/editorial/coastal-cliffs.png" alt="Costa mediterránea con acantilados y un velero" fill loading="eager" fetchPriority="high" sizes="(max-width: 900px) 100vw, 48vw" />
            </div>
            <Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad" className="featured-note">
              <b />
              <small>Artículo destacado</small>
              <h2>Por qué aprender frameworks no es suficiente para comprender la arquitectura.</h2>
              <span>Arquitectura de Software</span>
              <strong>Leer artículo <ArrowUpRight /></strong>
            </Link>
          </div>
        </section>

        <section className="pathways page-shell" aria-label="Explorar el Journal">
          <Link href="/es/articulos"><em>01 /</em><span><strong>Artículos recientes</strong><small>Últimas publicaciones del Journal.</small></span></Link>
          <Link href="/es/series"><em>02 /</em><span><strong>Series académicas</strong><small>Colecciones de lectura progresiva.</small></span></Link>
          <Link href="/es/comunidad"><em>03 /</em><span><strong>Comunidad</strong><small>Discusión, ideas y aprendizajes compartidos.</small></span></Link>
        </section>

        <section className="discovery page-shell">
          <div className="latest-section">
            <div className="section-heading">
              <div><div className="eyebrow"><span />01 / Latest writing</div><h2>Últimos artículos</h2></div>
              <Link href="/es/articulos">Ver todos <ArrowRight /></Link>
            </div>
            <div className="article-grid">
              {articles.map((article) => (
                <article className="article-card" key={article.title}>
                  <Link href="/es/articulos" className="article-image"><Image src={article.image} alt={article.alt} fill sizes="(max-width: 700px) 100vw, 22vw" /></Link>
                  <small>{article.discipline}</small>
                  <h3><Link href="/es/articulos">{article.title}</Link></h3>
                  <footer><span>{article.date} · {article.minutes}</span><button type="button" aria-label={`Guardar ${article.title}`}><Bookmark /></button></footer>
                </article>
              ))}
            </div>
          </div>

          <div className="discipline-section">
            <div className="eyebrow"><span />Disciplinas</div>
            <h2>Explora por área</h2>
            <ol>
              {disciplines.map(([number, name, color]) => (
                <li key={name} style={{ "--discipline-color": color } as React.CSSProperties}>
                  <Link href="/es/disciplinas"><i /><span>{number}</span><strong>{name}</strong><ArrowRight /></Link>
                </li>
              ))}
            </ol>
          </div>

          <NewsletterCard />
        </section>
      </main>
      <footer className="site-footer page-shell"><span>© 2026 Villamoros Journal</span><span>Ideas, sistemas y tecnología.</span></footer>
    </>
  );
}
