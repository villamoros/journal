"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";

import { markdownImportLimit, studioBlockInput, type DraftEdition, type StudioBlockInput, type StudioCommand, type StudioSection } from "@/modules/studio/contracts";
import { sendStudioCommand, studioErrorMessage } from "@/modules/studio/client";
import { fields, newSection, useStudioDraft, type StudioEditorProps } from "@/modules/studio/use-studio-draft";
import "./studio-editor.css";
import { readJournalBlock } from "@/modules/editorial/articles/journal-block";
import { sectionRange } from "@/modules/studio/section-range";
import { richTextPlainText } from "@/modules/studio/rich-text";
import { ArrowUpRight, CheckSquare, Edit, Menu, Settings } from "./icons";
import { StudioBlockComposer, studioBlockKinds } from "./studio-block-composer";
import { EditorialMediaBlock } from "./editorial-media-block";
import { StudioSchedule, type ScheduleView } from "./studio-schedule";

const StudioRichEditor = dynamic(() => import("./studio-rich-editor").then((module) => module.StudioRichEditor), {
  ssr: false,
  loading: () => <div className="studio-writing-placeholder" role="status">Cargando editor…</div>,
});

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
      const result = await sendStudioCommand({ action: "create", title: String(form.get("title")), slug: String(form.get("slug")), locale: form.get("locale") === "en" ? "en" : "es" });
      if (!result.id) throw new Error("missing_result");
      router.push(`/admin/editorial/${result.id}`);
    } catch (cause) {
      setError(studioErrorMessage(cause));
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

type PendingImport = { operationId: string; revision: string; fingerprint: string };
const definiteImportFailures = new Set(["revision_conflict", "draft_missing", "section_limit", "markdown_empty",
  "markdown_section_limit", "markdown_block_limit", "image_unavailable", "markdown_import_rolled_back",
  "hygraph_permission", "hygraph_request_limit", "hygraph_schema", "hygraph_validation"]);

type EditorPublication = { schedule?: ScheduleView; workerConfigured: boolean };

export function StudioEditorEntry({ openEditor, ...props }: StudioEditorProps & EditorPublication & { openEditor: boolean }) {
  const { edition, writable, bodyReady } = props;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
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
      const result = await sendStudioCommand({ action: "importMarkdown", id: edition.id, revision: current.revision, operationId: current.operationId, markdown });
      const revision = result.revision;
      if (!revision) throw new Error("missing_result");
      operation.current = undefined;
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
      setFile(undefined);
      startNavigation(() => {
        router.replace(`/admin/editorial/${edition.id}?revision=${encodeURIComponent(revision)}`);
      });
    } catch (cause) {
      if (storageKey && cause instanceof Error && definiteImportFailures.has(cause.message)) {
        operation.current = undefined;
        try { sessionStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
      }
      setError(studioErrorMessage(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (editing || openEditor || !writable || !bodyReady) return <StudioEditor key={`${edition.id}:${edition.updatedAt}`} {...props} />;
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

function StudioEditor(props: StudioEditorProps & EditorPublication) {
  const { edition, summary, bodyReady, writable } = props;
  const router = useRouter();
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
  const { form, setForm, body, setBody, savedBody, storedBlocks, lastSaved, revision, setRevision, status, setStatus,
    message, setMessage, recovery, recoveredText, recoveryKey, dirty, saveDisabled, beginMutation, endMutation, save, recover } = useStudioDraft(props, releasePending);
  const hasBody = storedBlocks.length > 0 || savedBody.length > 0;
  const language = edition.language.toLowerCase();
  const locale = language === "es" || language === "en" ? language : null;
  const published = edition.published[0];
  const mutationPendingOrStale = releasePending || status === "saving" || status === "conflict";
  const blocked = dirty || mutationPendingOrStale;
  const confirmLabel = action === "publish" ? "Publicar" : action === "unpublish" ? "Retirar" : "Eliminar edición";
  const readOnly = !writable || releasePending;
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
    if (!writable || !locale || !action || mutationPendingOrStale ||
      (action === "delete" ? typedSlug !== edition.slug : dirty)) return;
    const expected = action === "unpublish" ? published?.updatedAt : revision;
    if (!expected || !beginMutation()) return;
    setReleasing(true);
    setMessage("");
    try {
      const result = await sendStudioCommand({ action, id: edition.id, locale, slug: edition.slug, revision: expected });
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
      setMessage(studioErrorMessage(cause));
    } finally {
      endMutation();
      setReleasing(false);
    }
  }

  useEffect(() => {
    if (removal) removeDialog.current?.showModal();
  }, [removal]);

  async function saveStructure(command: Extract<StudioCommand, { action: "insertBlock" | "editBlock" | "deleteBlock" }>) {
    if (!writable || !bodyReady || blocked || !beginMutation()) throw new Error("Guarda los cambios pendientes y vuelve a intentarlo.");
    setReleasing(true);
    try {
      const result = await sendStudioCommand(command);
      const savedRevision = result.revision;
      if (!savedRevision) throw new Error("missing_result");
      setRevision(savedRevision);
      setMessage(command.action === "deleteBlock" ? "Contenido eliminado del borrador." : "Bloque guardado.");
      startRefresh(() => router.replace(`/admin/editorial/${edition.id}?revision=${encodeURIComponent(savedRevision)}`, { scroll: false }));
    } catch (cause) {
      if (cause instanceof Error && cause.message === "revision_conflict") setStatus("conflict");
      throw new Error(studioErrorMessage(cause));
    } finally {
      endMutation();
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
      requestAnimationFrame(() => document.getElementById("journal-main")?.focus({ preventScroll: true }));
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
              onClick={() => setAction("publish")}>{published ? "Publicar cambios ahora" : "Publicar ahora"}</button>
            {published && <button type="button" className="button secondary" disabled={blocked} onClick={() => setAction("unpublish")}>Retirar</button>}
            <button type="button" className="button studio-danger" disabled={mutationPendingOrStale}
              onClick={() => { setTypedSlug(""); setAction("delete"); }}>Eliminar edición</button>
          </div>}
          {!action && <StudioSchedule id={edition.id} locale={locale} slug={edition.slug} revision={revision}
            schedule={props.schedule} disabled={blocked} hasBody={hasBody} workerConfigured={props.workerConfigured} />}
        </section>}
        {showMessage && <p role="status">{message}</p>}
      </div>}
    </dialog>
  </div>;
}
