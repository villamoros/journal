"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";

import { markdownImportLimit, studioBlockInput, studioSections, type DraftEdition, type StudioBlockInput, type StudioCommand, type StudioSection } from "@/modules/studio/contracts";
import { readJournalBlock } from "@/modules/editorial/articles/journal-block";
import { sectionRange } from "@/modules/studio/section-range";
import { plainParagraphs, richTextPlainText } from "@/modules/studio/rich-text";
import { ArrowUpRight, CheckSquare, Edit, Menu, Settings } from "./icons";
import { StudioBlockComposer, studioBlockKinds } from "./studio-block-composer";
import { EditorialMediaBlock } from "./editorial-media-block";

const StudioRichEditor = dynamic(() => import("./studio-rich-editor").then((module) => module.StudioRichEditor), {
  ssr: false,
  loading: () => <div className="studio-writing-placeholder" role="status">Cargando editor…</div>,
});

const messages: Record<string, string> = {
  markdown_empty: "El archivo no tiene contenido de artículo después del título.",
  markdown_section_limit: "Una sección supera el límite de texto. Divide el contenido con encabezados o acorta el encabezado.",
  markdown_block_limit: "Un bloque supera los límites del Journal. Revisa la longitud del código, la cita o las dimensiones de la tabla.",
  markdown_import_rolled_back: "Hygraph rechazó un lote y Studio retiró los bloques que alcanzó a importar. Recarga el borrador antes de reintentar.",
  markdown_import_partial: "La importación se interrumpió. Recarga y revisa qué bloques quedaron guardados antes de volver a importar el archivo.",
  import_confirmation_pending: "Hay una importación sin confirmar para esta revisión. Abre el borrador y revisa los bloques antes de continuar.",
  import_operation_mismatch: "La operación corresponde a otra revisión o archivo. Abre el borrador para comprobar su estado.",
  import_storage_unavailable: "El registro de importaciones no está disponible. El archivo sigue en tu equipo.",
  hygraph_permission: "El token de Studio carece del permiso de Hygraph para esta operación.",
  hygraph_request_limit: "Hygraph rechazó la solicitud por tamaño. Reduce la extensión del bloque o guarda los cambios en secciones más pequeñas.",
  hygraph_schema: "El esquema de Hygraph no admite un campo o componente que requiere esta operación.",
  hygraph_validation: "Hygraph rechazó el formato de un campo o bloque del borrador.",
  hygraph_timeout: "Hygraph tardó demasiado en responder. Recarga el borrador para confirmar qué cambios se guardaron.",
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
  invalid_body: "El cuerpo supera los límites del editor. Divide las secciones muy largas.",
  image_unavailable: "Selecciona una imagen que siga publicada en Hygraph.",
  formatted_summary: "El resumen contiene formato. Edítalo en Hygraph.",
  write_not_configured: "Falta configurar el token de escritura de Studio.",
  draft_missing: "El borrador ya no está disponible.",
  hygraph_rejected: "Hygraph rechazó la operación. Comprueba los permisos de la credencial de Studio y el estado de la edición.",
  sign_in_required: "Tu sesión expiró. Inicia sesión de nuevo.",
  owner_required: "Solo la cuenta propietaria puede modificar artículos.",
};

async function send(command: StudioCommand): Promise<{
  id?: string; revision?: string; deleted?: boolean; savedSections?: DraftEdition["bodyBlocks"];
}> {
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

function downloadDraft(filename: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

function newSection(anchorId: string): StudioSection {
  return { anchorId, heading: "", headingLevel: 2, content: plainParagraphs("") };
}

type StudioEditorProps = {
  edition: Omit<DraftEdition, "summary">; summary: string | null; sections: StudioSection[];
  initialAnchor: string; bodyReady: boolean; writable: boolean;
};

type PendingImport = { operationId: string; revision: string; fingerprint: string };
const definiteImportFailures = new Set(["revision_conflict", "draft_missing", "section_limit", "markdown_empty",
  "markdown_section_limit", "markdown_block_limit", "image_unavailable", "markdown_import_rolled_back",
  "hygraph_permission", "hygraph_request_limit", "hygraph_schema", "hygraph_validation"]);

export function StudioEditorEntry({ openEditor, ...props }: StudioEditorProps & { openEditor: boolean }) {
  const { edition, writable, bodyReady } = props;
  const router = useRouter();
  const [editing, setEditing] = useState(openEditor || !writable || !bodyReady);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [navigationPending, startNavigation] = useTransition();
  const pending = useRef(false);
  const operation = useRef<PendingImport | undefined>(undefined);
  const appending = edition.bodyBlocks.length > 0 || edition.published.length > 0;

  function choose(candidate?: File) {
    if (!candidate || pending.current) return;
    setError("");
    if (!/\.(?:md|markdown)$/i.test(candidate.name) || candidate.size === 0 || candidate.size > markdownImportLimit) {
      setFile(undefined);
      setError("Elige un archivo .md o .markdown con contenido y de hasta 150 kB.");
      return;
    }
    setFile(candidate);
  }

  async function importMarkdown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || pending.current || !writable || !bodyReady) return;
    pending.current = true;
    setBusy(true);
    setError("");
    let markdown: string;
    try {
      markdown = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      setError("Comprueba que el archivo esté codificado en UTF-8 y vuelve a intentarlo.");
      pending.current = false;
      setBusy(false);
      return;
    }
    let storageKey: string | undefined;
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(markdown));
      const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      storageKey = `journal:studio-import:${edition.id}:${fingerprint}`;
      let saved: PendingImport | null = null;
      try { saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); } catch { /* Storage can be disabled. */ }
      const previous = saved?.fingerprint === fingerprint && typeof saved.operationId === "string" && typeof saved.revision === "string" ? saved
        : operation.current?.fingerprint === fingerprint ? operation.current : undefined;
      const current = previous ?? { operationId: crypto.randomUUID(), revision: edition.updatedAt, fingerprint };
      operation.current = current;
      try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch { /* Storage can be disabled. */ }
      const result = await send({ action: "importMarkdown", id: edition.id, revision: current.revision, operationId: current.operationId, markdown });
      const revision = result.revision;
      if (!revision) throw new Error("missing_result");
      operation.current = undefined;
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
      setFile(undefined);
      startNavigation(() => {
        router.replace(`/admin/editorial/${edition.id}?revision=${encodeURIComponent(revision)}`);
        setEditing(true);
      });
    } catch (cause) {
      if (storageKey && cause instanceof Error && definiteImportFailures.has(cause.message)) {
        operation.current = undefined;
        try { sessionStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
      }
      setError(errorMessage(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (editing) return <StudioEditor key={`${edition.id}:${edition.updatedAt}`} {...props} />;
  return <div className="studio-import-entry studio-writing-paper">
    <Link className="studio-writing-back" href="/admin/editorial">← Editorial</Link>
    <h1>Importar artículo</h1>
    <p>{edition.title}</p>
    <form className="studio-fields" onSubmit={importMarkdown}>
      <label className="studio-markdown-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.preventDefault();
        if (!navigationPending) choose(event.dataTransfer.files[0]);
      }}>
        <strong>{file ? file.name : "Arrastra tu archivo Markdown aquí"}</strong>
        <span>.md o .markdown · hasta 150 kB</span>
        <input type="file" accept=".md,.markdown" aria-label="Seleccionar archivo Markdown" disabled={busy || navigationPending}
          onChange={(event) => choose(event.target.files?.[0])} />
      </label>
      <p>{appending ? "El archivo se agregará al final del borrador y conservará el contenido existente."
        : "El archivo se convertirá en secciones y bloques editables del borrador."}</p>
      {error && <p role="alert">{error}</p>}
      <div className="studio-actions">
        <button className="button primary" type="submit" disabled={!file || busy || navigationPending}>
          {busy || navigationPending ? "Importando…" : "Importar y editar"}
        </button>
        {error && file && <button className="button secondary" type="button" onClick={() => downloadDraft(file.name, file)}>
          Descargar archivo
        </button>}
        <button className="button secondary" type="button" disabled={busy || navigationPending} onClick={() => setEditing(true)}>
          {appending ? "Abrir editor" : "Escribir sin archivo"}
        </button>
        {error && <a className="button secondary" href={`/admin/editorial/${edition.id}`}>Recargar borrador</a>}
      </div>
    </form>
  </div>;
}

function editableMedia(block: DraftEdition["bodyBlocks"][number]) {
  switch (block.__typename) {
    case "CodeBlock": return studioBlockInput.safeParse({
      kind: "code", code: block.code, language: block.language || "text", title: block.title ?? "",
    }).data;
    case "QuoteBlock": return studioBlockInput.safeParse({ kind: "quote", quote: block.quote, attribution: block.attribution ?? "" }).data;
    case "TableBlock": return studioBlockInput.safeParse({ kind: "table", data: block.data, caption: block.caption ?? "" }).data;
    case "TextSection": return studioBlockInput.safeParse({
      kind: "heading", title: block.heading, level: block.headingLevel === 3 ? 3 : 2,
    }).data;
    case "FigureBlock": return studioBlockInput.safeParse({
      kind: "figure", assetId: block.assets?.[0]?.id, alt: block.alt ?? "", caption: block.caption ?? "",
    }).data;
    case "CalloutBlock": return readJournalBlock(block.title, block.content?.raw);
  }
}

function StudioEditor({ edition, summary, sections, initialAnchor, bodyReady, writable }: StudioEditorProps) {
  const router = useRouter();
  const [form, setForm] = useState<Fields>(() => ({
    title: edition.title, dek: edition.dek ?? "", excerpt: edition.excerpt ?? "",
    seoTitle: edition.seoTitle ?? "", seoDescription: edition.seoDescription ?? "", summary: summary ?? "",
  }));
  const [saved, setSaved] = useState(form);
  const [body, setBody] = useState(() => {
    const lastAnchor = edition.bodyBlocks.at(-1)?.anchorId;
    return lastAnchor && sections.some(({ anchorId }) => anchorId === lastAnchor)
      ? sections : [...sections, newSection(initialAnchor)];
  });
  const [savedBody, setSavedBody] = useState(sections);
  const [storedBlocks, setStoredBlocks] = useState(edition.bodyBlocks);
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
  const [focusMode, setFocusMode] = useState(false);
  const [panel, setPanel] = useState<"outline" | "settings">("settings");
  const [insertAt, setInsertAt] = useState<{ after?: string; splitAt?: number; kind: StudioBlockInput["kind"]; edit?: { id: string; initial: StudioBlockInput } } | null>(null);
  const [removal, setRemoval] = useState<{ blockId: string; scope: "section" | "block"; expectedIds: string[]; title: string } | null>(null);
  const [removeError, setRemoveError] = useState("");
  const removeDialog = useRef<HTMLDialogElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const publication = useRef<HTMLHeadingElement>(null);
  const writing = useRef<HTMLDivElement>(null);
  const subtitle = useRef<HTMLTextAreaElement>(null);
  const nextFocus = useRef<string | null>(null);
  const releasePending = releasing || refreshing;
  const locked = useRef(false);
  const metadataDirty = fields.some(([name]) => form[name] !== saved[name]);
  const changedSections = useMemo(() => body.filter((section) => {
    const previous = savedBody.find((savedSection) => savedSection.anchorId === section.anchorId);
    return previous ? section !== previous : Boolean(section.heading.trim() || richTextPlainText(section.content).trim());
  }), [body, savedBody]);
  const dirty = metadataDirty || changedSections.length > 0;
  const hasBody = storedBlocks.length > 0 || savedBody.length > 0;
  const valid = form.title.trim().length >= 4;
  const language = edition.language.toLowerCase();
  const locale = language === "es" || language === "en" ? language : null;
  const published = edition.published[0];
  const recoveryKey = `journal:studio:${edition.id}`;
  const mutationPendingOrStale = releasePending || status === "saving" || status === "conflict";
  const blocked = dirty || mutationPendingOrStale;
  const confirmLabel = action === "publish" ? "Publicar" : action === "unpublish" ? "Retirar" : "Eliminar edición";
  const readOnly = !writable || releasePending;
  const saveDisabled = readOnly || !valid || status === "saving" || status === "conflict";
  const wordCount = useMemo(() => body.reduce((words, section) => {
    const text = [section.heading, richTextPlainText(section.content)].join(" ").trim();
    return words + (text ? text.split(/\s+/u).length : 0);
  }, 0), [body]);
  const sectionByAnchor = new Map(body.map((section, index) => [section.anchorId, { section, index }]));
  const manuscript = storedBlocks.map((block) => {
    const section = block.anchorId ? sectionByAnchor.get(block.anchorId)?.section : undefined;
    return section ? { ...block, heading: section.heading, headingLevel: section.headingLevel } : block;
  });
  const storedAnchors = new Set(storedBlocks.flatMap(({ anchorId }) => anchorId ? [anchorId] : []));
  const manuscriptRows = [
    ...manuscript.map((block) => ({ block, text: block.anchorId ? sectionByAnchor.get(block.anchorId) : undefined })),
    ...body.flatMap((section, index) => storedAnchors.has(section.anchorId) ? [] : [{ block: undefined, text: { section, index } }]),
  ];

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
    if (bodyReady && changedSections.some((section) => !section.heading.trim() && !richTextPlainText(section.content).trim())) {
      setMessage("Escribe el texto de las secciones nuevas o quítalas antes de guardar.");
      return;
    }
    if (bodyReady && !studioSections.safeParse(changedSections).success) {
      setMessage(messages.invalid_body);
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
      if (bodyReady) setSavedBody(body.filter((section) => savedBody.includes(section) || changedSections.includes(section)));
      if (result.savedSections) {
        const savedSections = result.savedSections;
        setStoredBlocks((current) => {
          const ids = new Set(current.map(({ id }) => id));
          return [...current, ...savedSections.filter(({ id }) => !ids.has(id))];
        });
      }
      setRevision(result.revision);
      setStatus("ready");
      setLastSaved(new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }));
      setMessage(!bodyReady && changedSections.length ? "Metadatos guardados en Hygraph. El cuerpo sigue pendiente." : "Borrador guardado.");
      if (bodyReady || !changedSections.length) {
        try {
          const copy = JSON.stringify({ revision, form, body });
          if (sessionStorage.getItem(recoveryKey) === copy) sessionStorage.removeItem(recoveryKey);
        } catch { /* Storage can be disabled. */ }
      }
    } catch (cause) {
      setStatus(cause instanceof Error && cause.message === "revision_conflict" ? "conflict" : "error");
      setMessage(errorMessage(cause));
    } finally {
      locked.current = false;
    }
  }, [body, bodyReady, changedSections, dirty, edition.id, form, metadataDirty, recoveryKey, revision, saved.summary, savedBody, status, summary, valid, writable]);

  useEffect(() => {
    if (!writable || !valid || status !== "ready" || releasePending || (!metadataDirty && (!bodyReady || !changedSections.length))) return;
    if (bodyReady && changedSections.some((section) => !section.heading.trim() && !richTextPlainText(section.content).trim())) return;
    const timer = window.setTimeout(() => void save(), 1200);
    return () => window.clearTimeout(timer);
  }, [bodyReady, changedSections, metadataDirty, releasePending, save, status, valid, writable]);

  useEffect(() => {
    function saveShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!saveDisabled && !event.repeat) void save();
    }
    window.addEventListener("keydown", saveShortcut);
    return () => window.removeEventListener("keydown", saveShortcut);
  }, [save, saveDisabled]);

  useEffect(() => {
    const anchor = nextFocus.current;
    if (!anchor) return;
    const section = document.getElementById(`editor-${anchor}`);
    const observer = new MutationObserver(focusBody);
    function focusBody() {
      const surface = section?.querySelector<HTMLElement>(".studio-writing-surface");
      if (!surface) return;
      nextFocus.current = null;
      surface.focus();
      observer.disconnect();
    }
    if (section) observer.observe(section, { childList: true, subtree: true });
    focusBody();
    return () => observer.disconnect();
  }, [body.length]);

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
        setRecoveredText(recoveredBody?.map(({ heading, content }) => [heading, richTextPlainText(content)].filter(Boolean).join("\n")).join("\n\n") || "");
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

  function patchSection(anchorId: string, change: Partial<Pick<StudioSection, "heading" | "content">>) {
    setBody((current) => current.map((section) => section.anchorId === anchorId ? { ...section, ...change } : section));
  }

  function addSection() {
    const anchor = `section-${crypto.randomUUID()}`;
    nextFocus.current = anchor;
    setBody((current) => [...current, newSection(anchor)]);
  }

  function showPanel(next: "outline" | "settings") {
    setPanel(next);
    drawer.current?.showModal();
  }

  function goToSection(anchorId: string, heading?: number) {
    drawer.current?.close();
    const section = document.getElementById(`editor-${anchorId}`);
    const target = heading === undefined ? section : section?.querySelectorAll<HTMLElement>(".studio-writing-surface :is(h2, h3)")[heading];
    target?.scrollIntoView({ block: "start" });
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  async function confirmAction() {
    if (!writable || !locale || !action || mutationPendingOrStale || locked.current ||
      (action === "delete" ? typedSlug !== edition.slug : dirty)) return;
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

  useEffect(() => {
    if (removal) removeDialog.current?.showModal();
  }, [removal]);

  async function saveStructure(command: Extract<StudioCommand, { action: "insertBlock" | "editBlock" | "deleteBlock" }>) {
    if (!writable || !bodyReady || blocked || locked.current) throw new Error("Guarda los cambios pendientes y vuelve a intentarlo.");
    locked.current = true;
    setReleasing(true);
    try {
      const result = await send(command);
      const savedRevision = result.revision;
      if (!savedRevision) throw new Error("missing_result");
      setRevision(savedRevision);
      setMessage(command.action === "deleteBlock" ? "Contenido eliminado del borrador." : "Bloque guardado.");
      startRefresh(() => router.replace(`/admin/editorial/${edition.id}?revision=${encodeURIComponent(savedRevision)}`, { scroll: false }));
    } catch (cause) {
      if (cause instanceof Error && cause.message === "revision_conflict") setStatus("conflict");
      throw new Error(errorMessage(cause));
    } finally {
      locked.current = false;
      setReleasing(false);
    }
  }

  async function insertBlock(block: StudioBlockInput) {
    if (!insertAt) return;
    await saveStructure(insertAt.edit ? { action: "editBlock", id: edition.id, revision, blockId: insertAt.edit.id, block }
      : { action: "insertBlock", id: edition.id, revision, after: insertAt.after, splitAt: insertAt.splitAt, block });
  }

  async function removeBlock() {
    if (!removal) return;
    setRemoveError("");
    try {
      const { blockId, scope, expectedIds } = removal;
      await saveStructure({ action: "deleteBlock", id: edition.id, revision, blockId, scope, expectedIds });
      removeDialog.current?.close();
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "No se pudo eliminar el contenido.");
    }
  }

  function renderSection(section: StudioSection, index: number, blockId?: string) {
    const Heading = section.headingLevel === 3 ? "h3" : "h2";
    return <section id={`editor-${section.anchorId}`} key={section.anchorId}
      className="studio-manuscript-section" aria-label={`Sección ${index + 1}`}>
      {section.heading.trim() && <Heading>{section.heading.trim()}</Heading>}
      <StudioRichEditor value={section.content} readOnly={readOnly} label={body.length === 1 ? "Cuerpo del artículo" : `Texto de la sección ${index + 1}`}
        renderInsert={blockId ? (splitAt) => insertButton(blockId, splitAt) : undefined}
        onChange={(content) => patchSection(section.anchorId, { content })} />
    </section>;
  }

  function insertButton(after?: string, splitAt?: number) {
    if (!writable || !bodyReady) return null;
    return <details name="studio-insert-points" className="studio-insert-point" onKeyDown={(event) => {
      if (event.key !== "Escape" || !event.currentTarget.open) return;
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }}>
      <summary aria-label={splitAt ? "Insertar después de este párrafo" : "Insertar bloque"} title="Insertar bloque">
        <span aria-hidden="true">＋</span>
      </summary>
      <div className="studio-insert-options" role="group" aria-label="Bloques del artículo">
        {studioBlockKinds.map(([kind, label]) => <button key={kind} type="button" className="studio-writing-tool"
          aria-haspopup="dialog" disabled={releasePending || status === "conflict"} onClick={(event) => {
            const menu = event.currentTarget.closest("details");
            menu?.querySelector("summary")?.focus();
            if (menu) menu.open = false;
            setInsertAt({ after, splitAt, kind });
          }}>{label}</button>)}
      </div>
    </details>;
  }

  const statusText = status === "saving" ? "Guardando…" : status === "conflict" ? "Conflicto de versiones"
    : status === "error" ? "Error al guardar" : dirty ? "Cambios pendientes" : lastSaved ? `Guardado · ${lastSaved}` : "Borrador al día";
  const showMessage = message && (message !== "Borrador guardado." && message !== "El borrador está al día.");

  return <div className="studio-writing" data-focus={focusMode} ref={writing}>
    <header className="studio-writing-header">
      <div className="studio-writing-location">
        <Link href="/admin/editorial" className="studio-writing-back" aria-label="Volver a Editorial"><span aria-hidden="true">←</span> Editorial</Link>
        <span className="studio-writing-state">{published ? "Publicada" : "Borrador"} · {edition.language.toUpperCase()}</span>
      </div>
      <div className="studio-writing-commands" aria-label="Acciones del borrador" role="group">
        <span className="studio-writing-status" data-status={status} role="status" aria-atomic="true">
          {!dirty && status === "ready" && <CheckSquare aria-hidden="true" />} {statusText}
        </span>
        <button type="button" className="studio-writing-tool" aria-pressed={focusMode} onClick={() => setFocusMode((value) => !value)}>
          <Edit aria-hidden="true" /><span>{focusMode ? "Salir de enfoque" : "Enfoque"}</span>
        </button>
        <button type="button" className="studio-writing-tool" aria-haspopup="dialog" onClick={() => showPanel("outline")}>
          <Menu aria-hidden="true" /><span>Índice</span>
        </button>
        <button type="button" className="studio-writing-tool" aria-haspopup="dialog" onClick={() => showPanel("settings")}>
          <Settings aria-hidden="true" /><span>Ajustes</span>
        </button>
        {locale && (blocked
          ? <button className="button secondary" type="button" disabled title="Guarda los cambios para previsualizarlos">Vista previa</button>
          : <Link className="button secondary" href={`/admin/preview/${locale}/${edition.slug}?revision=${encodeURIComponent(revision)}`}
            prefetch={false} target="_blank">Vista previa <ArrowUpRight aria-hidden="true" /></Link>)}
        {writable && <button type="button" className="button primary" onClick={() => void save()} disabled={saveDisabled}
          aria-keyshortcuts="Control+s Meta+s">Guardar borrador</button>}
        {writable && locale && <button type="button" className="studio-writing-tool" aria-haspopup="dialog"
          disabled={releasePending || status === "saving"} onClick={() => {
            showPanel("settings");
            requestAnimationFrame(() => publication.current?.focus());
          }}>Publicar o eliminar</button>}
      </div>
    </header>
    <div className="studio-writing-paper">
      {showMessage && <p className="studio-editor-note" role={status === "error" || status === "conflict" ? "alert" : "status"}>{message}</p>}
      {!writable && <p className="studio-editor-note">Esta edición está disponible en modo lectura.</p>}
      {!bodyReady && <p className="studio-editor-note">El cuerpo se conserva en esta pestaña mientras Hygraph no tenga disponibles los campos de <code>TextSection</code>.</p>}
      <form className="studio-manuscript" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="sr-only" htmlFor="studio-article-title">Título</label>
        <textarea id="studio-article-title" className="studio-manuscript-title" rows={2} required minLength={4} maxLength={180}
          placeholder="Título del artículo" value={form.title} readOnly={readOnly} onChange={(event) => {
            setForm((current) => ({ ...current, title: event.target.value.replace(/[\r\n]+/g, " ") }));
          }} onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); subtitle.current?.focus(); }
          }} />
        <label className="sr-only" htmlFor="studio-article-subtitle">Subtítulo</label>
        <textarea id="studio-article-subtitle" ref={subtitle} className="studio-manuscript-subtitle" rows={1} maxLength={320}
          placeholder="Añade un subtítulo" value={form.dek} readOnly={readOnly}
          onChange={(event) => setForm((current) => ({ ...current, dek: event.target.value }))}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              writing.current?.querySelector<HTMLElement>(".studio-writing-surface")?.focus();
            }
          }} />
        {manuscriptRows.map(({ block, text }, index) => {
          const media = block && ["FigureBlock", "QuoteBlock", "CodeBlock", "CalloutBlock", "TableBlock"].includes(block.__typename);
          const edit = block && writable && bodyReady ? editableMedia(block) : undefined;
          return <div key={text?.section.anchorId ?? block?.id} className="studio-manuscript-item">
            {text ? renderSection(text.section, text.index, block?.id) : block && media
              ? <div className="studio-manuscript-media"><EditorialMediaBlock preview english={language === "en"}
                block={{ ...block, asset: block.assets?.[0], caption: block.caption ?? block.title }} /></div>
              : <p className="studio-muted">Bloque existente · {block?.__typename}</p>}
            {block && writable && bodyReady && <div className="studio-section-actions">
              {edit && <button type="button" className="studio-writing-tool" aria-haspopup="dialog"
                disabled={blocked} onClick={() => setInsertAt({ kind: edit.kind, edit: { id: block.id, initial: edit } })}>
                {edit.kind === "heading" ? "Editar encabezado" : "Editar bloque"}
              </button>}
              <button type="button" className="studio-writing-tool studio-section-remove" aria-haspopup="dialog"
                disabled={blocked} title={dirty ? "Guarda el borrador antes de eliminar contenido" : undefined} onClick={() => {
                  const group = sectionRange(manuscript, block.id);
                  setRemoveError("");
                  setRemoval({ blockId: block.id, scope: group.length ? "section" : "block",
                    expectedIds: (group.length ? group : [block]).map(({ id }) => id),
                    title: block.heading?.trim() || (edit && "title" in edit ? edit.title : block.caption ?? "") });
                }}>{block.heading?.trim() && block.__typename === "TextSection" ? "Eliminar sección" : "Eliminar bloque"}</button>
            </div>}
            {block && index < manuscriptRows.length - 1 && insertButton(block.id)}
          </div>;
        })}
        {insertButton()}
        <footer className="studio-manuscript-footer">
          {writable && <button type="button" className="studio-writing-tool" disabled={releasePending || body.length >= 20}
            onClick={addSection}><span aria-hidden="true">＋</span> Añadir sección</button>}
          <span>{wordCount} {wordCount === 1 ? "palabra" : "palabras"}</span>
        </footer>
      </form>
      {recovery && <label className="studio-fields">Copia recuperada<textarea readOnly rows={8}
        value={[...fields.map(([name, label]) => `${label}\n${recovery[name]}`), recoveredText].join("\n\n")} /></label>}
      {(dirty || recovery) && <button className="button secondary" type="button" onClick={() => {
        let copy = JSON.stringify({ revision, form, body }, null, 2);
        if (recovery && !dirty) {
          try { copy = sessionStorage.getItem(recoveryKey) ?? copy; } catch { /* Storage can be disabled. */ }
        }
        downloadDraft(`${edition.slug}-borrador.json`, new Blob([copy], { type: "application/json" }));
      }}>Exportar copia del borrador</button>}
    </div>
    {removal && <dialog ref={removeDialog} className="studio-link-dialog" aria-labelledby="studio-remove-content"
      onClose={() => setRemoval(null)} onCancel={(event) => { if (releasePending) event.preventDefault(); }}>
      <div className="studio-insert-link">
        <h2 id="studio-remove-content">{removal.scope === "section" ? "Eliminar sección" : "Eliminar bloque"}</h2>
        {removal.title && <p><strong>{removal.title}</strong></p>}
        <p>{removal.expectedIds.length === 1 ? "Se quitará 1 bloque del borrador."
          : `Se quitarán los ${removal.expectedIds.length} bloques de esta sección, incluidas sus subsecciones.`}</p>
        {removeError && <p role="alert">{removeError}</p>}
        <div className="studio-actions">
          <button type="button" className="button secondary" disabled={releasePending} onClick={() => removeDialog.current?.close()}>Cancelar</button>
          <button type="button" className="button studio-danger" disabled={blocked}
            onClick={() => void removeBlock()}>{releasePending ? "Eliminando…" : "Confirmar eliminación"}</button>
        </div>
      </div>
    </dialog>}
    {insertAt && <StudioBlockComposer kind={insertAt.kind} initial={insertAt.edit?.initial} onInsert={insertBlock} onClose={() => setInsertAt(null)} />}
    <dialog ref={drawer} className="studio-writing-drawer" aria-labelledby="studio-writing-panel-title" onClose={() => setAction(null)}>
      <div className="studio-drawer-heading">
        <h2 id="studio-writing-panel-title">{panel === "outline" ? "Índice del artículo" : "Ajustes editoriales"}</h2>
        <button type="button" className="studio-writing-tool" onClick={() => drawer.current?.close()}>Cerrar</button>
      </div>
      {panel === "outline" ? <div className="studio-drawer-body">
        <ol className="studio-outline">
          {body.map((section, index) => <li key={section.anchorId}>
            <button type="button" className="studio-writing-tool" onClick={() => goToSection(section.anchorId)}>
              {section.heading.trim() || (body.length === 1 ? "Cuerpo del artículo" : `Sección ${index + 1}`)}
            </button>
            {section.content.children.some(({ type }) => type.startsWith("heading-")) && <ul>
              {section.content.children.filter(({ type }) => type.startsWith("heading-")).map((heading, headingIndex) => {
                const title = richTextPlainText({ children: [heading] }).trim();
                return title && <li key={headingIndex} data-level={heading.type}>
                  <button type="button" className="studio-writing-tool" onClick={() => goToSection(section.anchorId, headingIndex)}>{title}</button>
                </li>;
              })}
            </ul>}
            {writable && <details className="studio-outline-settings">
              <summary>Opciones de la sección</summary>
              <label>Título en el índice público<input value={section.heading} maxLength={180} readOnly={readOnly}
                onChange={(event) => patchSection(section.anchorId, { heading: event.target.value })} /></label>
              {body.length > 1 && !savedBody.some(({ anchorId }) => anchorId === section.anchorId) && <button type="button" className="button secondary"
                disabled={readOnly || status === "saving"}
                onClick={() => setBody((current) => current.filter(({ anchorId }) => anchorId !== section.anchorId))}>Quitar sección nueva</button>}
            </details>}
          </li>)}
        </ol>
      </div> : <div className="studio-drawer-body studio-fields">
        <div className="studio-writing-route">
          <span>Ruta de la edición</span>
          <code>/{locale ?? edition.language}/articulos/{edition.slug}</code>
        </div>
        {fields.map(([name, label, limit]) => {
          if (name === "title" || name === "dek") return null;
          if (name === "summary" && summary === null) return <p key={name}>El resumen con formato se edita en Hygraph.</p>;
          const props = {
            maxLength: limit, value: form[name], readOnly,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setForm((current) => ({ ...current, [name]: event.target.value })),
          };
          return <label key={name}>{label}{name === "seoTitle"
            ? <input {...props} />
            : <textarea {...props} rows={name === "summary" ? 4 : 2} />}</label>;
        })}
        {writable && <button type="button" className="button secondary" disabled={status === "saving" || releasePending}
          onClick={() => { recover(); drawer.current?.close(); }}>Recuperar cambios locales</button>}
        {locale && writable && <section className="studio-writing-release">
          <h3 ref={publication} tabIndex={-1}>Publicación</h3>
          {blocked && action !== "delete" && !releasePending && status !== "saving" && <p role="status">{status === "conflict"
            ? "Hay una revisión más reciente. Conserva tus cambios y recarga la edición."
            : "Guarda el borrador antes de publicar o retirar la edición."}</p>}
          {action ? <div className="studio-confirm">
            <p>{confirmLabel} <strong>/{locale}/articulos/{edition.slug}</strong></p>
            {action === "delete" && dirty && <p>Los cambios pendientes de este borrador se descartarán al eliminar la edición.</p>}
            {action === "delete" && <label>Escribe <code>{edition.slug}</code> para confirmar la eliminación permanente
              <input value={typedSlug} onChange={(event) => setTypedSlug(event.target.value)} disabled={releasePending} />
            </label>}
            <div className="studio-actions">
              <button type="button" className={action === "delete" ? "button studio-danger" : "button primary"}
                disabled={mutationPendingOrStale || (action === "delete" ? typedSlug !== edition.slug : dirty)}
                onClick={() => void confirmAction()}>{action === "delete" ? "Eliminar definitivamente" : "Confirmar"}</button>
              <button type="button" className="button secondary" disabled={releasePending} onClick={() => setAction(null)}>Cancelar</button>
            </div>
          </div> : <div className="studio-actions">
            <button type="button" className="button primary" disabled={blocked || !hasBody}
              onClick={() => setAction("publish")}>{published ? "Publicar cambios" : "Publicar"}</button>
            {published && <button type="button" className="button secondary" disabled={blocked} onClick={() => setAction("unpublish")}>Retirar</button>}
            <button type="button" className="button studio-danger" disabled={mutationPendingOrStale}
              onClick={() => { setTypedSlug(""); setAction("delete"); }}>Eliminar edición</button>
          </div>}
        </section>}
        {showMessage && <p role="status">{message}</p>}
      </div>}
    </dialog>
  </div>;
}
