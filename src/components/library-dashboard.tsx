"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { ArrowRight, Bell, Bookmark, CheckSquare, Clock, Comment, Envelope, Globe, Layers, More, Play, Settings, Shield, User } from "./icons";

const savedArticles = [
  { discipline: "Ingeniería de Software", title: "Estrategias de testing en aplicaciones Rails grandes", minutes: 12, image: "/images/editorial/modular-blocks.png" },
  { discipline: "Inteligencia Artificial", title: "Agentes de IA en producción: patrones, riesgos y diseño", minutes: 15, image: "/images/editorial/windswept-pine.png" },
  { discipline: "Diseño de Productos", title: "Validación de ideas: ¿qué tan temprano es “demasiado”?", minutes: 8, image: "/images/editorial/coastal-cliffs.png" },
] as const;

export function LibraryDashboard() {
  const [newsletter, setNewsletter] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [saved, setSaved] = useState<Set<string>>(() => new Set(savedArticles.map((article) => article.title)));

  function toggleSaved(title: string) {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title); else next.add(title);
      return next;
    });
  }

  return (
    <div className="library-dashboard">
      <header className="library-heading">
        <div className="eyebrow"><span />Mi espacio / Biblioteca</div>
        <h1>Mi <em>Biblioteca</em></h1>
        <p>Tus lecturas, avances y participación en Villamoros Journal.</p>
      </header>

      <section className="library-stats" aria-label="Resumen de biblioteca">
        <div><Bookmark /><strong>24</strong><span>Guardados</span></div>
        <div><Play /><strong>4</strong><span>En curso</span></div>
        <div><CheckSquare /><strong>18</strong><span>Terminados</span></div>
        <div><Layers /><strong>6</strong><span>Series seguidas</span></div>
      </section>

      <div className="library-columns">
        <div className="library-main-column">
          <section className="library-section continue-reading">
            <div className="library-section-title"><h2><span />Continuar leyendo</h2><Link href="/es/mi-espacio/progreso">Ver progreso completo <ArrowRight /></Link></div>
            <article>
              <div className="continue-image"><Image src="/images/editorial/coastal-cliffs.png" alt="Acantilados mediterráneos" fill sizes="(max-width: 700px) 100vw, 18vw" /></div>
              <div className="continue-copy"><small>Arquitectura de Software · Serie</small><h3>Decisiones arquitectónicas y atributos de calidad</h3><p>Volumen I &nbsp;·&nbsp; Capítulo 4</p><div className="reading-progress"><span style={{ width: "64%" }} /><b>64 %</b></div><footer><span><Clock />~ 12 min restantes</span><Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad">Continuar <ArrowRight /></Link></footer></div>
            </article>
          </section>

          <section className="library-section saved-recently">
            <div className="library-section-title"><h2><span />Guardados recientes</h2><Link href="/es/articulos">Ver biblioteca <ArrowRight /></Link></div>
            <div className="saved-grid">
              {savedArticles.map((article) => (
                <article key={article.title}>
                  <Link className="saved-image" href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad"><Image src={article.image} alt="" fill sizes="(max-width: 660px) 100vw, 18vw" /></Link>
                  <small>{article.discipline}</small>
                  <h3><Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad">{article.title}</Link></h3>
                  <footer><span><Clock />{article.minutes} min</span><div><button type="button" className={saved.has(article.title) ? "saved" : ""} aria-label={`${saved.has(article.title) ? "Quitar de guardados" : "Guardar"}: ${article.title}`} aria-pressed={saved.has(article.title)} onClick={() => toggleSaved(article.title)}><Bookmark /></button><button type="button" aria-label={`Más opciones para ${article.title}`}><More /></button></div></footer>
                </article>
              ))}
            </div>
          </section>

          <section className="library-section recent-comments">
            <div className="library-section-title"><h2><span />Mis comentarios recientes</h2><Link href="/es/mi-espacio/comentarios">Ver todos <ArrowRight /></Link></div>
            <Link href="/es/comunidad"><Comment /><span><strong>En “¿Cómo definir límites de contexto en un sistema que ya está en producción?”</strong><small>Excelente enfoque. Añadiría la importancia de medir el acoplamiento real antes de extraer…</small></span><time>Hace 4 h</time><ArrowRight /></Link>
            <Link href="/es/comunidad"><Comment /><span><strong>En “Agentes de IA: ¿orquestación con n8n o con código propio?”</strong><small>Muy clara la comparación. En mi caso, n8n funcionó bien para la primera versión, pero…</small></span><time>Hace 2 días</time><ArrowRight /></Link>
          </section>
        </div>

        <aside className="library-side-column">
          <section className="library-panel overall-progress">
            <h2><span />Progreso general</h2>
            <div className="overall-progress-content"><div className="progress-ring"><strong>72 %</strong><small>Avance total</small></div><ul><li><i className="complete" /><span>Terminados</span><b>18</b></li><li><i className="ongoing" /><span>En curso</span><b>4</b></li><li><i /><span>Guardados</span><b>24</b></li></ul></div>
          </section>

          <section className="library-panel quick-preferences">
            <h2><span />Preferencias</h2>
            <Link href="/es/mi-espacio/preferencias"><User /><span><strong>Perfil</strong><small>Información pública y avatar</small></span><ArrowRight /></Link>
            <Link href="/es/mi-espacio/preferencias"><Globe /><span><strong>Idioma</strong><small>Español · Inglés</small></span><ArrowRight /></Link>
            <Link href="/es/mi-espacio/preferencias"><Settings /><span><strong>Tema</strong><small>Claro · Oscuro · Automático</small></span><ArrowRight /></Link>
            <button type="button" onClick={() => setNewsletter((current) => !current)}><Envelope /><span><strong>Newsletter</strong><small>Recibir nuevas publicaciones</small></span><i className={`account-switch ${newsletter ? "on" : ""}`} aria-label={`Newsletter ${newsletter ? "activado" : "desactivado"}`} /></button>
            <button type="button" onClick={() => setNotifications((current) => !current)}><Bell /><span><strong>Notificaciones</strong></span><i className={`account-switch ${notifications ? "on" : ""}`} aria-label={`Notificaciones ${notifications ? "activadas" : "desactivadas"}`} /></button>
            <Link href="/es/mi-espacio/preferencias"><Shield /><span><strong>Privacidad</strong><small>Gestión de datos y cuenta</small></span><ArrowRight /></Link>
          </section>

          <section className="library-series-promo">
            <div className="eyebrow light"><span />Series en tu ruta</div>
            <h2>Continúa con la serie<br />Fundamentos de<br />Arquitectura de Software</h2>
            <Link href="/es/series">Ver serie <ArrowRight /></Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
