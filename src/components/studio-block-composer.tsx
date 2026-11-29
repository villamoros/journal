"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { codeLanguages, studioImage, type StudioBlockInput, type StudioImage } from "@/modules/studio/contracts";

const kinds = [["figure", "Imagen"], ["quote", "Cita"], ["code", "Código"]] as const;

export function StudioBlockComposer({ onClose, onInsert }: {
  onClose: () => void;
  onInsert: (block: StudioBlockInput) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<StudioBlockInput["kind"]>("figure");
  const [search, setSearch] = useState("");
  const [images, setImages] = useState<StudioImage[]>([]);
  const [selected, setSelected] = useState<StudioImage>();
  const [library, setLibrary] = useState<"waiting" | "ready" | "error">("waiting");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (kind !== "figure") return;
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
  }, [kind, search]);

  async function insert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || (kind === "figure" && !selected)) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    const block: StudioBlockInput = kind === "figure" && selected
      ? { kind, assetId: selected.id, alt: field("alt"), caption: field("caption") }
      : kind === "quote" ? { kind, quote: field("quote"), attribution: field("attribution") }
        : { kind: "code", code: field("code"), language: codeLanguages.find((language) => language === field("language")) ?? "text", title: field("title") };
    if ((block.kind === "figure" && !block.alt.trim()) || (block.kind === "quote" && !block.quote.trim()) ||
      (block.kind === "code" && !block.code.trim())) { setError("Completa el campo principal del bloque."); return; }
    sending.current = true;
    setPending(true);
    setError("");
    try {
      await onInsert(block);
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
      <h2 id="studio-block-title">Insertar bloque</h2>
      <button type="button" className="studio-writing-tool" disabled={pending} onClick={() => dialog.current?.close()}>Cerrar</button>
    </div>
    <form className="studio-drawer-body studio-fields" onSubmit={insert}>
      <div className="studio-actions" role="group" aria-label="Tipo de bloque">
        {kinds.map(([value, label]) => <button key={value} type="button" className={kind === value ? "button primary" : "button secondary"}
          aria-pressed={kind === value} disabled={pending} onClick={() => { setKind(value); setError(""); }}>{label}</button>)}
      </div>
      {kind === "figure" && <>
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
        <label>Texto alternativo<input name="alt" required maxLength={260} readOnly={pending} /></label>
        <label>Pie de imagen<textarea name="caption" rows={2} maxLength={500} readOnly={pending} /></label>
      </>}
      {kind === "quote" && <>
        <label>Cita<textarea name="quote" rows={5} required maxLength={4000} readOnly={pending} /></label>
        <label>Atribución<input name="attribution" maxLength={260} readOnly={pending} /></label>
      </>}
      {kind === "code" && <>
        <label>Lenguaje<select name="language" defaultValue="text" disabled={pending}>
          {codeLanguages.map((language) => <option key={language} value={language}>{language === "text" ? "Texto sin formato" : language}</option>)}
        </select></label>
        <label>Título<input name="title" maxLength={180} readOnly={pending} /></label>
        <label>Código<textarea className="studio-code-input" name="code" rows={9} required maxLength={12000} readOnly={pending} spellCheck={false} /></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={pending || (kind === "figure" && !selected)}>
        {pending ? "Insertando…" : "Insertar en el borrador"}
      </button>
    </form>
  </dialog>;
}
