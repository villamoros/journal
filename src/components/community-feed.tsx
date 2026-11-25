"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";

import { ArrowUpRight, Bookmark, Comment, Edit, Heart, HelpCircle, Layers, Lightbulb, Users } from "./icons";

const tabs = [
  ["Conversaciones", Comment],
  ["Preguntas", HelpCircle],
  ["Ideas", Lightbulb],
  ["Recursos", Layers],
] as const;

type CommunityKind = (typeof tabs)[number][0];
type Post = {
  id: number;
  kind: CommunityKind;
  discipline: string;
  title: string;
  excerpt: string;
  tags: readonly string[];
  replies: number;
  likes: number;
  time: string;
  image: string;
};

const initialPosts: readonly Post[] = [
  { id: 1, kind: "Conversaciones", discipline: "Arquitectura de Software", title: "¿Cómo definir límites de contexto en un sistema que ya está en producción?", excerpt: "Estoy trabajando en la evolución de un monolito hacia una arquitectura modular… ¿qué criterios prácticos usan para identificar límites de contexto sin detener el negocio?", tags: ["DDD", "Monolito", "Modularización"], replies: 24, likes: 18, time: "Hace 4 h", image: "/images/editorial/coastal-cliffs.png" },
  { id: 2, kind: "Conversaciones", discipline: "Inteligencia Artificial", title: "Agentes de IA: ¿orquestación con n8n o con código propio?", excerpt: "Estoy validando un flujo de agentes para automatizar análisis de datos y generación de reportes. ¿Qué experiencia han tenido con n8n frente a una orquestación propia?", tags: ["Agentes IA", "n8n", "Orquestación"], replies: 16, likes: 27, time: "Hace 8 h", image: "/images/editorial/modular-blocks.png" },
  { id: 3, kind: "Conversaciones", discipline: "Ingeniería de Software", title: "Estrategias de testing en aplicaciones Rails grandes", excerpt: "¿Cómo estructuran la estrategia de pruebas —unitarias, de integración y e2e— en aplicaciones Ruby on Rails con alta complejidad y tiempo de ejecución largo?", tags: ["Ruby on Rails", "Testing", "CI/CD"], replies: 32, likes: 40, time: "Ayer", image: "/images/editorial/windswept-pine.png" },
  { id: 4, kind: "Conversaciones", discipline: "Diseño de Productos", title: "Validación de ideas: ¿qué tan temprano es “demasiado temprano”?", excerpt: "Quiero compartir mi enfoque de discovery para nuevos productos digitales y conocer cómo deciden el momento adecuado para validar una idea con usuarios reales.", tags: ["Product Discovery", "Validación", "Lean"], replies: 11, likes: 15, time: "Ayer", image: "/images/editorial/coastal-cliffs.png" },
  { id: 5, kind: "Preguntas", discipline: "Arquitectura de Software", title: "¿Qué documentación sobrevive realmente al paso del tiempo?", excerpt: "Busco un conjunto mínimo de artefactos que ayude al equipo sin convertir la documentación en un proyecto paralelo.", tags: ["ADR", "C4", "Documentación"], replies: 19, likes: 23, time: "Hace 2 días", image: "/images/editorial/windswept-pine.png" },
  { id: 6, kind: "Ideas", discipline: "Estrategia Tecnológica", title: "La deuda técnica también es una decisión de producto", excerpt: "Propongo tratar la deuda como una cartera de inversión, con impacto, riesgo y horizonte explícitos.", tags: ["Deuda técnica", "Estrategia"], replies: 8, likes: 31, time: "Hace 3 días", image: "/images/editorial/modular-blocks.png" },
  { id: 7, kind: "Recursos", discipline: "Ingeniería de Sistemas", title: "Plantilla abierta para mapear dependencias entre equipos", excerpt: "Una plantilla ligera para visualizar dependencias técnicas, organizacionales y de conocimiento.", tags: ["Plantilla", "Sistemas"], replies: 6, likes: 35, time: "Hace 4 días", image: "/images/editorial/coastal-cliffs.png" },
] as const;

const englishPostCopy = [
  ["How do you define bounded contexts in a system already in production?", "I am evolving a monolith toward a modular architecture. Which practical criteria do you use to identify boundaries without stopping the business?"],
  ["AI agents: orchestration with n8n or custom code?", "I am validating an agent workflow for data analysis and reporting. What has your experience been with n8n versus custom orchestration?"],
  ["Testing strategies for large Rails applications", "How do you structure unit, integration and end-to-end testing in complex Ruby on Rails applications with long execution times?"],
  ["Idea validation: how early is too early?", "I want to compare product discovery approaches and how teams choose the right moment to validate an idea with real users."],
  ["Which architecture documentation actually survives over time?", "I am looking for a minimal set of artifacts that helps the team without turning documentation into a parallel project."],
  ["Technical debt is also a product decision", "Treat technical debt as an investment portfolio with explicit impact, risk and time horizon."],
  ["Open template for mapping dependencies between teams", "A lightweight template for visualizing technical, organizational and knowledge dependencies."],
] as const;

export function CommunityFeed({ locale = "es" }: { locale?: "es" | "en" }) {
  const [activeTab, setActiveTab] = useState<CommunityKind>("Conversaciones");
  const [sort, setSort] = useState("Más recientes");
  const [posts, setPosts] = useState<readonly Post[]>(initialPosts);
  const [liked, setLiked] = useState<Set<number>>(() => new Set());
  const [composerOpen, setComposerOpen] = useState(false);

  const visiblePosts = useMemo(() => {
    const matching = posts.filter((post) => post.kind === activeTab);
    return sort === "Más populares" ? matching.toSorted((first, second) => (second.likes + second.replies) - (first.likes + first.replies)) : matching;
  }, [activeTab, posts, sort]);

  function toggleLike(id: number) {
    setLiked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const excerpt = String(form.get("content") ?? "").trim();
    const kind = String(form.get("kind") ?? activeTab) as CommunityKind;
    if (!title || !excerpt) return;
    setPosts((current) => [{ id: Date.now(), kind, discipline: "Comunidad", title, excerpt, tags: ["Nueva conversación"], replies: 0, likes: 0, time: "Ahora", image: "/images/editorial/coastal-cliffs.png" }, ...current]);
    setActiveTab(kind);
    setComposerOpen(false);
  }

  return (
    <>
      <div className="community-controls">
        <div className="community-tabs" aria-label="Tipos de publicaciones">
          {tabs.map(([name, Icon]) => <button key={name} type="button" className={activeTab === name ? "active" : ""} aria-pressed={activeTab === name} onClick={() => setActiveTab(name)}><Icon />{locale === "es" ? name : ({Conversaciones:"Conversations",Preguntas:"Questions",Ideas:"Ideas",Recursos:"Resources"} as Record<string,string>)[name]}</button>)}
        </div>
        <label className="community-sort"><span>{locale === "es" ? "Ordenar:" : "Sort:"}</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label={locale === "es" ? "Ordenar publicaciones" : "Sort posts"}><option value="Más recientes">{locale === "es" ? "Más recientes" : "Most recent"}</option><option value="Más populares">{locale === "es" ? "Más populares" : "Most popular"}</option></select></label>
      </div>

      <div className="community-layout">
        <section className="community-posts" aria-label={activeTab}>
          {visiblePosts.map((post) => {
            const translated = locale === "en" ? englishPostCopy[post.id - 1] : null;
            return (
            <article className="community-post" key={post.id}>
              <div className="community-post-image"><Image src={post.image} alt="" fill sizes="(max-width: 720px) 100vw, 18vw" /></div>
              <div className="community-post-copy">
                <small>{post.discipline}</small>
                <h2>{translated?.[0] ?? post.title}</h2>
                <p>{translated?.[1] ?? post.excerpt}</p>
                <div className="community-tags">{post.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
              </div>
              <aside className="community-post-stats">
                <span><Comment /><b>{post.replies}</b><small>{locale === "es" ? "respuestas" : "replies"}</small></span>
                <button type="button" className={liked.has(post.id) ? "liked" : ""} aria-label={`${liked.has(post.id) ? "Unlike" : "Like"} ${translated?.[0] ?? post.title}`} aria-pressed={liked.has(post.id)} onClick={() => toggleLike(post.id)}><Heart /><b>{post.likes + (liked.has(post.id) ? 1 : 0)}</b><small>{locale === "es" ? "me gusta" : "likes"}</small></button>
                <time>{post.time}</time>
              </aside>
            </article>
          )})}
        </section>

        <aside className="community-sidebar">
          <section className="community-cta">
            <div className="eyebrow light"><span />{locale === "es" ? "Participa" : "Participate"}</div>
            <h2>{locale === "es" ? "Inicia una conversación" : "Start a conversation"}</h2>
            <p>{locale === "es" ? "Comparte una pregunta, experiencia, idea o recurso con la comunidad." : "Share a question, experience, idea or resource with the community."}</p>
            <button type="button" onClick={() => setComposerOpen(true)}><Edit />{locale === "es" ? "Crear publicación" : "Create post"} <ArrowUpRight /></button>
          </section>

          <section className="community-panel community-members">
            <h2><span />Miembros destacados</h2>
            <ul>
              <li><i>CM</i><div><strong>Carolina M.</strong><small>Arquitectura de Software</small></div><span><b>128</b> contribuciones</span></li>
              <li><i>AR</i><div><strong>Andrés R.</strong><small>IA Aplicada</small></div><span><b>97</b> contribuciones</span></li>
              <li><i>FG</i><div><strong>Felipe G.</strong><small>Ingeniería de Software</small></div><span><b>84</b> contribuciones</span></li>
            </ul>
          </section>

          <section className="community-panel community-activity">
            <h2><span />Actividad reciente</h2>
            <ul><li><Comment /><p><strong>Carolina M.</strong> respondió en “Límites de contexto…”</p><time>4 h</time></li><li><Bookmark /><p><strong>Andrés R.</strong> guardó “Agentes de IA en producción”</p><time>6 h</time></li><li><Users /><p>5 nuevos miembros se unieron a la comunidad</p><time>12 h</time></li></ul>
          </section>
        </aside>
      </div>

      {composerOpen ? (
        <div className="community-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}>
          <section className="community-modal" role="dialog" aria-modal="true" aria-labelledby="community-composer-title">
            <button className="community-modal-close" type="button" aria-label="Cerrar" onClick={() => setComposerOpen(false)}>×</button>
            <div className="eyebrow"><span />Nueva publicación</div>
            <h2 id="community-composer-title">Comparte con la comunidad</h2>
            <form onSubmit={publish}>
              <label>Tipo<select name="kind" defaultValue={activeTab}>{tabs.map(([name]) => <option key={name}>{name}</option>)}</select></label>
              <label>Título<input name="title" required maxLength={120} placeholder="¿Qué quieres conversar?" autoFocus /></label>
              <label>Contenido<textarea name="content" required rows={5} placeholder="Añade contexto para que la comunidad pueda ayudarte…" /></label>
              <div><button type="button" className="button secondary" onClick={() => setComposerOpen(false)}>Cancelar</button><button type="submit" className="button primary">Publicar <ArrowUpRight /></button></div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
