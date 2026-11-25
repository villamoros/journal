"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ArrowRight, Calendar, ChevronDown, Comment, Heart, Layers, More } from "./icons";

type CommentKind = "Comentario" | "Respuesta" | "Mención";
type JournalComment = {
  title: string;
  discipline: string;
  type: string;
  kind: CommentKind;
  context: string;
  time: string;
  text: string;
  likes: number;
  replies: number;
  image: string;
};

const comments: readonly JournalComment[] = [
  { title: "¿Cómo definir límites de contexto en un sistema que ya está en producción?", discipline: "Arquitectura de Software", type: "Artículo", kind: "Comentario", context: "comentó", time: "hace 4 h", text: "Totalmente de acuerdo con el enfoque incremental. En mi experiencia, funciona bien comenzar con un mapeo de dependencias y luego aislar el dominio con un contrato claro. ¿Has probado usar eventos de dominio para desacoplar?", likes: 12, replies: 4, image: "/images/editorial/coastal-cliffs.png" },
  { title: "Agentes de IA: ¿orquestación con n8n o con código propio?", discipline: "Inteligencia Artificial", type: "Serie", kind: "Respuesta", context: "respondió a Carolina M.", time: "hace 2 días", text: "Si el flujo es principalmente de integración y automatización, n8n es una gran opción por su rapidez. Si necesitas control fino, evaluación o personalización avanzada del agente, un enfoque con código da más flexibilidad.", likes: 9, replies: 2, image: "/images/editorial/modular-blocks.png" },
  { title: "Validación de ideas: ¿qué tan temprano es “demasiado temprano”?", discipline: "Diseño de Productos", type: "Artículo", kind: "Mención", context: "comentó", time: "hace 5 días", text: "Me parece clave la distinción entre “validar interés” y “validar solución”. Muchas veces se salta la primera y se construye demasiado pronto. Un experimento simple de descubrimiento puede ahorrar meses de desarrollo.", likes: 21, replies: 6, image: "/images/editorial/windswept-pine.png" },
] as const;

const tabs = [["Todos", 38], ["Mis comentarios", 24], ["Respuestas", 11], ["Menciones", 3]] as const;

export function CommentsDashboard() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("Todos");
  const [discipline, setDiscipline] = useState("Todas");
  const [period, setPeriod] = useState("Últimos 30 días");
  const visible = useMemo(() => {
    const kind = tab === "Mis comentarios" ? "Comentario" : tab === "Respuestas" ? "Respuesta" : tab === "Menciones" ? "Mención" : null;
    return comments.filter((item) => (!kind || item.kind === kind) && (discipline === "Todas" || item.discipline === discipline));
  }, [discipline, tab]);

  return (
    <div className="comments-dashboard">
      <header className="comments-heading">
        <div className="eyebrow"><span />Mi espacio / Mis comentarios</div>
        <h1>Mis <em>Comentarios</em></h1>
        <p>Tus aportes, respuestas y conversaciones en el Journal.</p>
      </header>

      <div className="comments-toolbar">
        <div className="comments-tabs" aria-label="Filtrar comentarios">
          {tabs.map(([label, count]) => <button key={label} type="button" aria-pressed={tab === label} className={tab === label ? "active" : ""} onClick={() => setTab(label)}>{label} ({count})</button>)}
        </div>
        <label>Ordenar: <select aria-label="Ordenar comentarios"><option>Más recientes</option><option>Más populares</option><option>Más antiguos</option></select><ChevronDown /></label>
      </div>

      <div className="comments-columns">
        <section className="comments-list" aria-label={`Comentarios: ${tab}`}>
          {visible.length ? visible.map((item) => (
            <article className="comment-card" key={item.title}>
              <div className="comment-cover"><Image src={item.image} alt="" fill sizes="110px" /></div>
              <div className="comment-copy">
                <button type="button" className="comment-more" aria-label={`Más opciones para ${item.title}`}><More /></button>
                <small>{item.discipline} · {item.type}</small>
                <h2>{item.title}</h2>
                <div className="comment-author"><span>JV</span><p><strong>Juan Villamoros</strong> · {item.context} · {item.time}</p></div>
                <p>{item.text}</p>
                <footer><span><Heart /> {item.likes}</span><button type="button"><Comment />Responder ({item.replies})</button><Link href="/es/comunidad">{item.kind === "Respuesta" ? "Ver hilo" : "Ver conversación"}<ArrowRight /></Link></footer>
              </div>
            </article>
          )) : <div className="comments-empty"><Comment /><h2>No hay comentarios con estos filtros</h2><p>Prueba otra disciplina o categoría.</p></div>}
        </section>

        <aside className="comments-side">
          <section className="comments-panel activity-summary"><h2><span />Tu actividad</h2><div><Comment /><strong>24</strong><small>Comentarios publicados</small></div><div><ArrowRight /><strong>11</strong><small>Respuestas realizadas</small></div><div><span className="at-sign">@</span><strong>3</strong><small>Menciones recibidas</small></div></section>
          <section className="comments-panel interaction-list"><h2><span />Artículos con más interacción</h2>{comments.map((item, index) => <Link href="/es/articulos/decisiones-arquitectonicas-y-atributos-de-calidad" key={item.title}><Image src={item.image} alt="" width={66} height={50} /><span>{item.title}</span><b><Comment />{[18,16,11][index]}</b></Link>)}</section>
          <section className="comments-panel comments-filters"><h2><span />Filtros</h2><label><Layers />Disciplina<select value={discipline} onChange={(event) => setDiscipline(event.target.value)}><option>Todas</option><option>Arquitectura de Software</option><option>Inteligencia Artificial</option><option>Diseño de Productos</option></select></label><label><Comment />Tipo<select><option>Todos</option><option>Artículo</option><option>Serie</option></select></label><label><Calendar />Periodo<select value={period} onChange={(event) => setPeriod(event.target.value)}><option>Últimos 30 días</option><option>Últimos 7 días</option><option>Este año</option></select></label></section>
        </aside>
      </div>
    </div>
  );
}
