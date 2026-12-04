"use client";

import { EditorialImage } from "./editorial-image";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { ArticleLocale } from "@/modules/editorial/articles/article-contract";
import { ArrowUpRight } from "./icons";

type Slide = { slug: string; title: string; cover?: { url: string; alt?: string | null } | null };

export function FeaturedCarousel({ slides, locale }: { slides: Slide[]; locale: ArticleLocale }) {
  const es = locale === "es";
  const [index, setIndex] = useState(0);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const multiple = slides.length > 1;
  const playing = multiple && motionAllowed && !paused && !hover && !focus;
  const current = slides.length ? index % slides.length : 0;
  const slide = slides[current];

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionAllowed(!motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const tick = window.setInterval(() => setIndex((value) => (value + 1) % slides.length), 5000);
    return () => window.clearInterval(tick);
  }, [playing, slides.length]);

  return <section className={`hero-visual featured-carousel ${multiple ? "featured-carousel-multiple" : ""}`}
    aria-label={es ? "Selección editorial" : "Editorial selection"}
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false); }}>
    <div className="hero-frame">
      <EditorialImage src={slide?.cover?.url ?? "/images/editorial/coastal-cliffs.webp"} alt={slide?.cover?.alt ?? ""} fill
        sizes="(max-width: 900px) 100vw, 48vw" loading="eager" fetchPriority="high" />
    </div>
    <div aria-live={playing ? "off" : "polite"} className="featured-carousel-note">
      {slide ? <Link href={`/${locale}/articulos/${slide.slug}`} className="featured-note">
        <b aria-hidden="true" /><small>{es ? "Selección editorial" : "Editorial selection"}</small>
        <h2>{slide.title}</h2><strong>{es ? "Leer artículo" : "Read article"} <ArrowUpRight /></strong>
      </Link> : <div className="featured-note">
        <b aria-hidden="true" /><small>{es ? "Próximas publicaciones" : "Upcoming publications"}</small>
        <h2>{es ? "Una bitácora de decisiones de ingeniería" : "A field journal of engineering decisions"}</h2>
        <p>{es ? "Los primeros ensayos del Journal están en preparación." : "The Journal’s first essays are in preparation."}</p>
      </div>}
    </div>
    {multiple && <div className="featured-carousel-controls" role="group" aria-label={es ? "Controles de la selección" : "Selection controls"}>
      <button type="button" aria-label={es ? "Artículo anterior" : "Previous article"} onClick={() => setIndex((value) => (value + slides.length - 1) % slides.length)}>←</button>
      <span aria-hidden="true">{current + 1} / {slides.length}</span>
      <button type="button" aria-label={es ? "Siguiente artículo" : "Next article"} onClick={() => setIndex((value) => (value + 1) % slides.length)}>→</button>
      {motionAllowed && <button type="button" onClick={() => setPaused((value) => !value)}>
        {paused ? es ? "Reanudar" : "Resume" : es ? "Pausar" : "Pause"}
      </button>}
    </div>}
  </section>;
}
