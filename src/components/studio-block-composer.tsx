"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { codeLanguages, studioBlockInput, studioImage, type StudioBlockInput, type StudioImage } from "@/modules/studio/contracts";

export const studioBlockKinds = [
  ["heading", "Encabezado"], ["figure", "Imagen"], ["quote", "Cita"], ["video", "Vídeo"],
  ["embed", "Tarjeta de enlace"], ["newsletter", "Newsletter"], ["code", "Código"], ["table", "Tabla"],
] as const;

export function StudioBlockComposer({ kind, initial, onClose, onInsert }: {
  kind: StudioBlockInput["kind"];
  initial?: StudioBlockInput;
  onClose: () => void;
  onInsert: (block: StudioBlockInput) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [images, setImages] = useState<StudioImage[]>([]);
  const [selected, setSelected] = useState<StudioImage>();
  const [library, setLibrary] = useState<"waiting" | "ready" | "error">("waiting");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const title = initial && "title" in initial ? initial.title : "";
  const caption = initial && "caption" in initial ? initial.caption : "";
  const assetId = selected?.id ?? (initial?.kind === "figure" ? initial.assetId : undefined);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (kind !== "figure" || initial?.kind === "figure") return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLibrary("waiting");
      try {
        const response = await fetch(`/api/studio?images=${encodeURIComponent(search)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("library");
        const data = z.object({ images: z.array(studioImage) }).parse(await response.json());
        if (controller.signal.aborted) return;
        setImages(data.images);
        setLibrary("ready");
      } catch {
        if (!controller.signal.aborted) setLibrary("error");
      }
    }, search ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [initial?.kind, kind, search]);

  async function insert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || (kind === "figure" && !assetId)) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    let values;
    switch (kind) {
      case "figure": values = { assetId, alt: field("alt"), caption: field("caption") }; break;
      case "quote": values = { quote: field("quote"), attribution: field("attribution") }; break;
      case "code": values = { code: field("code"), language: field("language"), title: field("title") }; break;
      case "heading": values = { title: field("title"), level: Number(field("level")) }; break;
      case "video": values = { url: field("url"), title: field("title") }; break;
      case "table": {
        const source = field("table");
        const rows = source.split(/\r?\n/).filter((line) => line.trim()).map((line) =>
          source.includes("\t") || (initial?.kind === "table" && initial.data.headers.length === 1)
            ? line.split("\t") : line.trim().replace(/^\||\|$/g, "").split("|"));
        const [headers, ...dataRows] = rows;
        const body = dataRows[0]?.every((cell) => /^:?-{3,}:?$/.test(cell.trim())) ? dataRows.slice(1) : dataRows;
        values = { caption: field("caption"), data: { headers, rows: body } };
        break;
      }
      default: values = { url: field("url"), title: field("title"), description: field("description") };
    }
    const parsed = studioBlockInput.safeParse({ kind, ...values });
    if (!parsed.success) {
      setError(kind === "video" ? "Introduce un enlace HTTPS de YouTube o Vimeo y un título."
        : kind === "table" ? "Escribe encabezados y al menos una fila con el mismo número de columnas."
          : "Revisa los campos obligatorios y el formato de los datos.");
      return;
    }
    sending.current = true;
    setPending(true);
    setError("");
    try {
      await onInsert(parsed.data);
      dialog.current?.close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo insertar el bloque.");
      sending.current = false;
      setPending(false);
    }
  }

  return <dialog ref={dialog} className="studio-writing-drawer" aria-labelledby="studio-block-title" onClose={onClose}
    onCancel={(event) => { if (sending.current) event.preventDefault(); }}>
    <div className="studio-drawer-heading">
      <h2 id="studio-block-title">{initial ? "Editar · " : ""}{studioBlockKinds.find(([value]) => value === kind)?.[1]}</h2>
      <button type="button" className="studio-writing-tool" disabled={pending} onClick={() => dialog.current?.close()}>Cerrar</button>
    </div>
    <form className="studio-drawer-body studio-fields" onSubmit={insert}>
      {kind === "heading" && <>
        <label>Texto del encabezado<input name="title" required maxLength={180} defaultValue={title} readOnly={pending} /></label>
        <label>Nivel<select name="level" defaultValue={initial?.kind === "heading" ? initial.level : 2} disabled={pending}>
          <option value="2">Título de sección (H2)</option><option value="3">Subsección (H3)</option>
        </select></label>
      </>}
      {(kind === "video" || kind === "embed" || kind === "newsletter") && <>
        <label>Título<input name="title" required maxLength={180} defaultValue={title} readOnly={pending} /></label>
        <label>{kind === "newsletter" ? "URL del formulario de suscripción" : "URL"}
          <input name="url" type="url" required maxLength={2048} placeholder="https://…" defaultValue={initial && "url" in initial ? initial.url : ""} readOnly={pending} />
        </label>
        {kind !== "video" && <label>Descripción<textarea name="description" rows={3} maxLength={500} defaultValue={initial && "description" in initial ? initial.description : ""} readOnly={pending} /></label>}
      </>}
      {kind === "table" && <>
        <label>Pie de tabla<input name="caption" maxLength={500} defaultValue={caption} readOnly={pending} /></label>
        <label>Datos de la tabla<textarea name="table" required rows={8} maxLength={35000} readOnly={pending}
          aria-describedby="studio-table-help" placeholder={"Concepto | Definición\nLatencia | Tiempo de respuesta"}
          defaultValue={initial?.kind === "table" ? [initial.data.headers, ...initial.data.rows].map((row) => row.join("\t")).join("\n") : ""} /></label>
        <p id="studio-table-help">La primera línea contiene los encabezados. Separa las columnas con | o pega celdas de una hoja de cálculo.</p>
      </>}
      {kind === "figure" && <>
        {initial?.kind !== "figure" && <>
        <label>Buscar imagen publicada en Hygraph
          <input type="search" value={search} maxLength={120} disabled={pending} onChange={(event) => setSearch(event.target.value)} />
        </label>
        {library === "waiting" && <p role="status">Buscando imágenes…</p>}
        {library === "error" && <p role="status">No se pudo cargar la biblioteca de imágenes.</p>}
        {library === "ready" && (images.length ? <label>Imagen<select value={selected?.id ?? ""} disabled={pending}
          onChange={(event) => setSelected(images.find(({ id }) => id === event.target.value))}>
          <option value="">Selecciona una imagen</option>
          {selected && !images.some(({ id }) => id === selected.id) && <option value={selected.id}>{selected.fileName}</option>}
          {images.map(({ id, fileName }) => <option key={id} value={id}>{fileName}</option>)}
        </select></label> : <p role="status">No hay imágenes publicadas con esa búsqueda.</p>)}
        </>}
        <label>Texto alternativo<input name="alt" required maxLength={260} defaultValue={initial?.kind === "figure" ? initial.alt : ""} readOnly={pending} /></label>
        <label>Pie de imagen<textarea name="caption" rows={2} maxLength={500} defaultValue={caption} readOnly={pending} /></label>
      </>}
      {kind === "quote" && <>
        <label>Cita<textarea name="quote" rows={5} required maxLength={4000} defaultValue={initial?.kind === "quote" ? initial.quote : ""} readOnly={pending} /></label>
        <label>Atribución<input name="attribution" maxLength={260} defaultValue={initial?.kind === "quote" ? initial.attribution : ""} readOnly={pending} /></label>
      </>}
      {kind === "code" && <>
        <label>Lenguaje<select name="language" defaultValue={initial?.kind === "code" ? initial.language : "text"} disabled={pending}>
          {codeLanguages.map((language) => <option key={language} value={language}>{language === "text" ? "Texto sin formato" : language}</option>)}
        </select></label>
        <label>Título<input name="title" maxLength={180} defaultValue={title} readOnly={pending} /></label>
        <label>Código<textarea className="studio-code-input" name="code" rows={9} required maxLength={12000}
          defaultValue={initial?.kind === "code" ? initial.code : ""} readOnly={pending} spellCheck={false} /></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={pending || (kind === "figure" && !assetId)}>
        {pending ? "Guardando…" : initial ? "Guardar bloque" : "Insertar en el borrador"}
      </button>
    </form>
  </dialog>;
}
