"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";

import { studioSections, type DraftEdition, type StudioCommand, type StudioSection } from "@/modules/studio/contracts";

const messages: Record<string, string> = {
  invalid_input: "Revisa el título y los límites de los campos.",
  revision_conflict: "Hay una versión más reciente en Hygraph. Conserva tus cambios antes de recargar.",
  language_unavailable: "Este idioma todavía no está habilitado en Hygraph.",
  schema_requires_hygraph: "El esquema de Hygraph requiere campos adicionales para crear esta edición.",
  route_exists: "Ya existe una edición con esta ruta en el idioma seleccionado.",
  route_mismatch: "La ruta cambió en Hygraph. Recarga la edición para continuar.",
  body_required: "Guarda al menos una sección antes de publicar.",
  body_schema_unavailable: "Hygraph todavía no admite el cuerpo. Tu texto sigue disponible en esta pestaña.",
  section_empty: "Escribe texto en cada sección que quieras guardar.",
  section_read_only: "Una sección cambió o contiene formato avanzado. Recarga la edición antes de modificarla.",
  section_limit: "La edición alcanzó el límite de secciones.",
  formatted_summary: "El resumen contiene formato. Edítalo en Hygraph.",
  write_not_configured: "Falta configurar el token de escritura de Studio.",
  draft_missing: "El borrador ya no está disponible.",
  hygraph_rejected: "Hygraph rechazó la operación. Comprueba los permisos de la credencial de Studio y el estado de la edición.",
  sign_in_required: "Tu sesión expiró. Inicia sesión de nuevo.",
  owner_required: "Solo la cuenta propietaria puede modificar artículos.",
};

async function send(command: StudioCommand): Promise<{ id?: string; revision?: string; deleted?: boolean }> {
  const response = await fetch("/api/studio", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function errorMessage(cause: unknown) {
  return (cause instanceof Error && messages[cause.message]) || "La operación no se pudo confirmar. Revisa la edición en Hygraph antes de reintentar.";
}

export function StudioCreateForm({ writable }: { writable: boolean }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !writable) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await send({ action: "create", title: String(form.get("title")), slug: String(form.get("slug")), locale: form.get("locale") === "en" ? "en" : "es" });
      if (!result.id) throw new Error("missing_result");
      router.push(`/admin/editorial/${result.id}`);
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
      lock.current = false;
    }
  }

  return <form className="studio-fields" onSubmit={create}>
    <fieldset disabled={!writable || busy}>
      <label>Título<input name="title" required minLength={4} maxLength={180} /></label>
      <label>Slug<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={120} placeholder="arquitectura-modular" /></label>
      <label>Idioma<select name="locale"><option value="es">Español</option><option value="en">English</option></select></label>
      <button type="submit" className="button primary">{busy ? "Creando…" : "Crear borrador"}</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>;
}

const fields = [
  ["title", "Título", 180],
  ["dek", "Subtítulo", 320],
  ["excerpt", "Extracto", 400],
  ["seoTitle", "Título SEO", 100],
  ["seoDescription", "Descripción SEO", 200],
  ["summary", "Resumen", 1000],
] as const;
type Fields = Record<(typeof fields)[number][0], string>;

export function StudioEditor({ edition, summary, sections, bodyReady, writable }: {
  edition: Omit<DraftEdition, "summary">; summary: string | null; sections: StudioSection[]; bodyReady: boolean; writable: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Fields>(() => ({
    title: edition.title, dek: edition.dek ?? "", excerpt: edition.excerpt ?? "",
    seoTitle: edition.seoTitle ?? "", seoDescription: edition.seoDescription ?? "", summary: summary ?? "",
  }));
  const [saved, setSaved] = useState(form);
  const [body, setBody] = useState(sections);
  const [savedBody, setSavedBody] = useState(sections);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [revision, setRevision] = useState(edition.updatedAt);
  const [status, setStatus] = useState<"ready" | "saving" | "error" | "conflict">("ready");
  const [message, setMessage] = useState("");
  const [recovery, setRecovery] = useState<Fields | null>(null);
  const [recoveredText, setRecoveredText] = useState("");
  const [action, setAction] = useState<"publish" | "unpublish" | "delete" | null>(null);
  const [typedSlug, setTypedSlug] = useState("");
  const [releasing, setReleasing] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const releasePending = releasing || refreshing;
  const locked = useRef(false);
  const metadataDirty = fields.some(([name]) => form[name] !== saved[name]);
  const changedSections = useMemo(() => body.filter((section) => {
    const previous = savedBody.find((savedSection) => savedSection.anchorId === section.anchorId);
    return !previous || section.heading !== previous.heading || section.headingLevel !== previous.headingLevel || section.text !== previous.text;
  }), [body, savedBody]);
  const dirty = metadataDirty || changedSections.length > 0;
  const hasBody = edition.bodyBlocks.length > 0 || savedBody.length > 0;
  const valid = form.title.trim().length >= 4;
  const language = edition.language.toLowerCase();
  const locale = language === "es" || language === "en" ? language : null;
  const published = edition.published[0];
  const recoveryKey = `journal:studio:${edition.id}`;
  const blocked = dirty || releasePending || status === "saving" || status === "conflict";
  const confirmLabel = action === "publish" ? "Publicar" : action === "unpublish" ? "Retirar" : "Eliminar edición";

  const save = useCallback(async () => {
    if (locked.current || !writable || !valid || status === "conflict") return;
    if (!dirty) {
      setMessage("El borrador está al día.");
      return;
    }
    if (!bodyReady && !metadataDirty) {
      try {
        sessionStorage.setItem(recoveryKey, JSON.stringify({ revision, form, body }));
        setMessage("El texto se conserva en esta pestaña. Hygraph todavía no puede guardarlo.");
      } catch {
        setMessage("Esta pestaña no pudo guardar una copia. Copia el texto antes de salir.");
      }
      return;
    }
    if (bodyReady && changedSections.some((section) => !section.text.trim())) {
      setMessage("Escribe el texto de las secciones nuevas o quítalas antes de guardar.");
      return;
    }
    locked.current = true;
    setStatus("saving");
    setMessage("");
    try {
      const result = await send({ action: "save", id: edition.id, revision, ...form,
        summary: summary !== null && form.summary !== saved.summary ? form.summary : undefined,
        sections: bodyReady && changedSections.length ? changedSections : undefined });
      if (!result.revision) throw new Error("missing_result");
      setSaved(form);
      if (bodyReady) setSavedBody(body);
      setRevision(result.revision);
      setStatus("ready");
      setLastSaved(new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }));
      setMessage(!bodyReady && changedSections.length ? "Metadatos guardados en Hygraph. El cuerpo sigue pendiente." : "Borrador guardado.");
      if (bodyReady || !changedSections.length) {
        try { sessionStorage.removeItem(recoveryKey); } catch { /* Storage can be disabled. */ }
      }
    } catch (cause) {
      setStatus(cause instanceof Error && cause.message === "revision_conflict" ? "conflict" : "error");
      setMessage(errorMessage(cause));
    } finally {
      locked.current = false;
    }
  }, [body, bodyReady, changedSections, dirty, edition.id, form, metadataDirty, recoveryKey, revision, saved.summary, status, summary, valid, writable]);

  useEffect(() => {
    if (!writable || !valid || status !== "ready" || releasePending || (!metadataDirty && (!bodyReady || !changedSections.length))) return;
    if (bodyReady && changedSections.some((section) => !section.text.trim())) return;
    const timer = window.setTimeout(() => void save(), 1200);
    return () => window.clearTimeout(timer);
  }, [bodyReady, changedSections, metadataDirty, releasePending, save, status, valid, writable]);

  useEffect(() => {
    if (!writable || !dirty) return;
    try { sessionStorage.setItem(recoveryKey, JSON.stringify({ revision, form, body })); } catch { /* Storage can be disabled. */ }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [body, dirty, form, recoveryKey, revision, writable]);

  function recover() {
    try {
      const entry = JSON.parse(sessionStorage.getItem(recoveryKey) || "null");
      if (!entry || fields.some(([name, , limit]) => typeof entry.form?.[name] !== "string" || entry.form[name].length > limit)) {
        setMessage("Esta pestaña no tiene cambios guardados para recuperar.");
        return;
      }
      const recoveredBody = studioSections.safeParse(entry.body).data;
      if (entry.revision !== revision || status === "conflict") {
        setRecovery(entry.form as Fields);
        setRecoveredText(recoveredBody?.map(({ heading, text }) => [heading, text].filter(Boolean).join("\n")).join("\n\n") || "");
        setMessage("La revisión cambió. Copia los campos recuperados que quieras conservar.");
        return;
      }
      setForm(entry.form as Fields);
      if (recoveredBody) setBody(recoveredBody);
      setMessage("Cambios recuperados.");
    } catch {
      setMessage("La recuperación local no está disponible.");
    }
  }

  function patchSection(anchorId: string, change: Partial<Pick<StudioSection, "heading" | "text">>) {
    setBody((current) => current.map((section) => section.anchorId === anchorId ? { ...section, ...change } : section));
  }

  function addSection() {
    setBody((current) => [...current, { anchorId: `section-${crypto.randomUUID()}`, heading: "", headingLevel: 2, text: "" }]);
  }

  async function confirmAction() {
    if (!writable || !locale || !action || blocked || locked.current || (action === "delete" && typedSlug !== edition.slug)) return;
    const expected = action === "unpublish" ? published?.updatedAt : revision;
    if (!expected) return;
    locked.current = true;
    setReleasing(true);
    setMessage("");
    try {
      const result = await send({ action, id: edition.id, locale, slug: edition.slug, revision: expected });
      if (action === "delete") {
        if (!result.deleted) throw new Error("missing_result");
        try { sessionStorage.removeItem(recoveryKey); } catch { /* Storage can be disabled. */ }
        startRefresh(() => router.replace("/admin/editorial?deleted=1"));
        setAction(null);
        return;
      }
      setMessage(action === "publish" ? "Edición publicada." : "Edición retirada.");
      setAction(null);
      startRefresh(() => router.refresh());
    } catch (cause) {
      if (cause instanceof Error && cause.message === "revision_conflict") setStatus("conflict");
      setMessage(errorMessage(cause));
    } finally {
      locked.current = false;
      setReleasing(false);
    }
  }

  return <div className="studio-editor-grid studio-editor-columns">
    <section className="studio-panel">
      <h2>Estructura del artículo</h2>
      {body.length ? <ol>{body.map((section, index) => <li key={section.anchorId}>
        <a href={`#editor-${section.anchorId}`}>{section.heading || `Sección ${index + 1}`}</a>
      </li>)}</ol> : <p>Empieza con una sección de texto.</p>}
      {edition.bodyBlocks.length > sections.length && <p className="studio-muted">Los bloques con formato avanzado se conservan y se editan en Hygraph.</p>}
    </section>
    <section className="studio-panel">
      <div className="studio-panel-heading"><h2>Escribir artículo</h2>
        {lastSaved && <small>Último guardado · {lastSaved}</small>}
      </div>
      <form className="studio-fields" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="studio-actions">
          <button type="submit" className="button primary" disabled={!writable || !valid || status === "saving" || status === "conflict" || releasePending}>
            {status === "saving" ? "Guardando…" : "Guardar borrador"}
          </button>
          {writable && <button type="button" className="button secondary" disabled={status === "saving" || releasePending} onClick={recover}>Recuperar cambios locales</button>}
        </div>
        <p role="status">{status === "saving" ? "Guardando borrador…" : message || (dirty ? "Cambios pendientes" : "Sin cambios pendientes")}</p>
        <label>Título<input required minLength={4} maxLength={180} value={form.title} readOnly={!writable || releasePending}
          onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} /></label>
        {!bodyReady && <p className="studio-editor-note" role="status">Puedes escribir aquí. Mientras Hygraph no tenga los campos de <code>TextSection</code>, el texto sólo se conserva en esta pestaña.</p>}
        {body.map((section, index) => <fieldset id={`editor-${section.anchorId}`} key={section.anchorId} className="studio-text-section">
          <legend>Sección {index + 1}</legend>
          <label>Encabezado<input value={section.heading} maxLength={180} readOnly={!writable || releasePending}
            onChange={(event) => patchSection(section.anchorId, { heading: event.target.value })} /></label>
          <label>Texto<textarea value={section.text} rows={9} maxLength={12000} readOnly={!writable || releasePending}
            onChange={(event) => patchSection(section.anchorId, { text: event.target.value })} /></label>
          {!savedBody.some(({ anchorId }) => anchorId === section.anchorId) && <button type="button" className="button secondary"
            disabled={!writable || releasePending || status === "saving"} onClick={() => setBody((current) => current.filter(({ anchorId }) => anchorId !== section.anchorId))}>Quitar sección nueva</button>}
        </fieldset>)}
        <button type="button" className="button secondary" disabled={!writable || releasePending || body.length >= 20}
          onClick={addSection}>{body.length ? "Añadir sección" : "Escribir primera sección"}</button>
        <details className="studio-fields"><summary>Resumen y metadatos</summary>
        {fields.map(([name, label, limit]) => {
          if (name === "title") return null;
          if (name === "summary" && summary === null) return <p key={name}>El resumen con formato se edita en Hygraph.</p>;
          const props = {
            maxLength: limit, value: form[name], readOnly: !writable || releasePending,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setForm((current) => ({ ...current, [name]: event.target.value })),
          };
          return <label key={name}>{label}{name === "seoTitle"
            ? <input {...props} />
            : <textarea {...props} rows={name === "summary" ? 5 : 2} />}</label>;
        })}
        </details>
      </form>
      {recovery && <label className="studio-fields">Copia recuperada<textarea readOnly rows={8}
        value={[...fields.map(([name, label]) => `${label}\n${recovery[name]}`), recoveredText].join("\n\n")} /></label>}
    </section>
    <aside className="studio-editor-aside">
      <section className="studio-panel">
        <h2>Publicación</h2>
        <p>{edition.language.toUpperCase()} · {published ? "Publicada" : "Borrador"}</p>
        {locale && <p><Link className="button secondary" href={`/admin/preview/${locale}/${edition.slug}`} target="_blank">Vista previa ↗</Link></p>}
        {locale && <div className="studio-actions">
          <button className="button primary" disabled={!writable || blocked || !hasBody}
            onClick={() => setAction("publish")}>{published ? "Publicar cambios" : "Publicar"}</button>
          {published && <button className="button secondary" disabled={!writable || blocked}
            onClick={() => setAction("unpublish")}>Retirar</button>}
          <button className="button studio-danger" disabled={!writable || blocked}
            onClick={() => { setTypedSlug(""); setAction("delete"); }}>Eliminar edición</button>
        </div>}
        {action && <div className="studio-confirm">
          <p>{confirmLabel} <strong>/{locale}/articulos/{edition.slug}</strong></p>
          {action === "delete" && <div className="studio-fields">
            <p>La eliminación es permanente. Si la edición está publicada, dejará de estar disponible en el sitio.</p>
            <label>Escribe <code>{edition.slug}</code> para confirmar
              <input value={typedSlug} onChange={(event) => setTypedSlug(event.target.value)} disabled={releasePending} />
            </label>
          </div>}
          <div className="studio-actions">
            <button className={action === "delete" ? "button studio-danger" : "button primary"} disabled={blocked || (action === "delete" && typedSlug !== edition.slug)}
              onClick={() => void confirmAction()}>{action === "delete" ? "Eliminar definitivamente" : "Confirmar"}</button>
            <button className="button secondary" disabled={releasePending} onClick={() => setAction(null)}>Cancelar</button>
          </div>
        </div>}
      </section>
    </aside>
  </div>;
}
