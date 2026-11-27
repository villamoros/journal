"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import type { DraftEdition, StudioCommand } from "@/modules/studio/contracts";

const messages: Record<string, string> = {
  invalid_input: "Revisa el título y los límites de los campos.",
  revision_conflict: "Hay una versión más reciente en Hygraph. Conserva tus cambios antes de recargar.",
  language_unavailable: "Este idioma todavía no está habilitado en Hygraph.",
  schema_requires_hygraph: "El esquema de Hygraph requiere campos adicionales para crear esta edición.",
  route_exists: "Ya existe una edición con esta ruta en el idioma seleccionado.",
  route_mismatch: "La ruta cambió en Hygraph. Recarga la edición para continuar.",
  body_required: "Añade el contenido del artículo en Hygraph antes de publicarlo.",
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

export function StudioEditor({ edition, summary, writable }: {
  edition: Omit<DraftEdition, "summary">; summary: string | null; writable: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Fields>(() => ({
    title: edition.title, dek: edition.dek ?? "", excerpt: edition.excerpt ?? "",
    seoTitle: edition.seoTitle ?? "", seoDescription: edition.seoDescription ?? "", summary: summary ?? "",
  }));
  const [saved, setSaved] = useState(form);
  const [revision, setRevision] = useState(edition.updatedAt);
  const [status, setStatus] = useState<"ready" | "saving" | "error" | "conflict">("ready");
  const [message, setMessage] = useState("");
  const [recovery, setRecovery] = useState<Fields | null>(null);
  const [action, setAction] = useState<"publish" | "unpublish" | "delete" | null>(null);
  const [typedSlug, setTypedSlug] = useState("");
  const [releasing, setReleasing] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const releasePending = releasing || refreshing;
  const locked = useRef(false);
  const dirty = fields.some(([name]) => form[name] !== saved[name]);
  const valid = form.title.trim().length >= 4;
  const language = edition.language.toLowerCase();
  const locale = language === "es" || language === "en" ? language : null;
  const published = edition.published[0];
  const recoveryKey = `journal:studio:${edition.id}`;
  const blocked = dirty || releasePending || status === "saving" || status === "conflict";
  const confirmLabel = action === "publish" ? "Publicar" : action === "unpublish" ? "Retirar" : "Eliminar edición";

  const save = useCallback(async () => {
    if (locked.current || !writable || !dirty || !valid || status === "conflict") return;
    locked.current = true;
    setStatus("saving");
    setMessage("");
    try {
      const result = await send({ action: "save", id: edition.id, revision, ...form,
        summary: summary !== null && form.summary !== saved.summary ? form.summary : undefined });
      if (!result.revision) throw new Error("missing_result");
      setSaved(form);
      setRevision(result.revision);
      setStatus("ready");
      setMessage("Borrador guardado.");
      try { sessionStorage.removeItem(recoveryKey); } catch { /* Storage can be disabled. */ }
    } catch (cause) {
      setStatus(cause instanceof Error && cause.message === "revision_conflict" ? "conflict" : "error");
      setMessage(errorMessage(cause));
    } finally {
      locked.current = false;
    }
  }, [dirty, edition.id, form, recoveryKey, revision, saved.summary, status, summary, valid, writable]);

  useEffect(() => {
    if (!writable || !dirty || !valid || status !== "ready" || releasePending) return;
    const timer = window.setTimeout(() => void save(), 1200);
    return () => window.clearTimeout(timer);
  }, [dirty, releasePending, save, status, valid, writable]);

  useEffect(() => {
    if (!writable || !dirty) return;
    try { sessionStorage.setItem(recoveryKey, JSON.stringify({ revision, form })); } catch { /* Storage can be disabled. */ }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, form, recoveryKey, revision, writable]);

  function recover() {
    try {
      const entry = JSON.parse(sessionStorage.getItem(recoveryKey) || "null");
      if (!entry || fields.some(([name, , limit]) => typeof entry.form?.[name] !== "string" || entry.form[name].length > limit)) {
        setMessage("Esta pestaña no tiene cambios guardados para recuperar.");
        return;
      }
      if (entry.revision !== revision || status === "conflict") {
        setRecovery(entry.form as Fields);
        setMessage("La revisión cambió. Copia los campos recuperados que quieras conservar.");
        return;
      }
      setForm(entry.form as Fields);
      setMessage("Cambios recuperados.");
    } catch {
      setMessage("La recuperación local no está disponible.");
    }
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
      {edition.bodyBlocks.length ? <ol>{edition.bodyBlocks.map((block) => <li key={block.id}>{block.heading || block.__typename}</li>)}</ol>
        : <p>Añade los bloques del artículo en Hygraph.</p>}
    </section>
    <section className="studio-panel">
      <h2>Metadatos y resumen</h2>
      <form className="studio-fields" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        {fields.map(([name, label, limit]) => {
          if (name === "summary" && summary === null) return <p key={name}>El resumen con formato se edita en Hygraph.</p>;
          const props = {
            maxLength: limit, value: form[name], readOnly: !writable || releasePending,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setForm((current) => ({ ...current, [name]: event.target.value })),
          };
          return <label key={name}>{label}{name === "title" || name === "seoTitle"
            ? <input {...props} required={name === "title"} minLength={name === "title" ? 4 : undefined} />
            : <textarea {...props} rows={name === "summary" ? 5 : 2} />}</label>;
        })}
        <div className="studio-actions">
          <button type="submit" className="button primary" disabled={!dirty || !valid || status === "saving" || status === "conflict" || releasePending}>Guardar borrador</button>
          {writable && <button type="button" className="button secondary" disabled={status === "saving" || releasePending} onClick={recover}>Recuperar cambios locales</button>}
        </div>
      </form>
      <p role="status">{status === "saving" ? "Guardando…" : message || (dirty ? "Cambios pendientes" : "")}</p>
      {recovery && <label className="studio-fields">Copia recuperada<textarea readOnly rows={8}
        value={fields.map(([name, label]) => `${label}\n${recovery[name]}`).join("\n\n")} /></label>}
    </section>
    <aside className="studio-editor-aside">
      <section className="studio-panel">
        <h2>Publicación</h2>
        <p>{edition.language.toUpperCase()} · {published ? "Publicada" : "Borrador"}</p>
        {locale && <p><Link className="button secondary" href={`/admin/preview/${locale}/${edition.slug}`} target="_blank">Vista previa ↗</Link></p>}
        {locale && <div className="studio-actions">
          <button className="button primary" disabled={!writable || blocked || !edition.bodyBlocks.length}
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
