"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { studioSections, type DraftEdition, type StudioSection } from "./contracts";
import { plainParagraphs, richTextPlainText } from "./rich-text";
import { sendStudioCommand, studioErrorMessage, studioMessages } from "./client";

export const fields = [
  ["title", "Título", 180],
  ["dek", "Subtítulo", 320],
  ["excerpt", "Extracto", 400],
  ["seoTitle", "Título SEO", 100],
  ["seoDescription", "Descripción SEO", 200],
  ["summary", "Resumen", 1000],
] as const;
type Fields = Record<(typeof fields)[number][0], string>;

export function newSection(anchorId: string): StudioSection {
  return { anchorId, heading: "", headingLevel: 2, content: plainParagraphs("") };
}

export type StudioEditorProps = {
  edition: Omit<DraftEdition, "summary">; summary: string | null; sections: StudioSection[];
  initialAnchor: string; bodyReady: boolean; writable: boolean;
};

export function useStudioDraft({ edition, summary, sections, initialAnchor, bodyReady, writable }: StudioEditorProps, releasePending: boolean) {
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

  const locked = useRef(false);
  const beginMutation = useCallback(() => {
    if (locked.current) return false;
    locked.current = true;
    return true;
  }, []);
  const endMutation = useCallback(() => { locked.current = false; }, []);
  const metadataDirty = fields.some(([name]) => form[name] !== saved[name]);
  const changedSections = useMemo(() => body.filter((section) => {
    const previous = savedBody.find((savedSection) => savedSection.anchorId === section.anchorId);
    return previous ? section !== previous : Boolean(section.heading.trim() || richTextPlainText(section.content).trim());
  }), [body, savedBody]);
  const dirty = metadataDirty || changedSections.length > 0;

  const valid = form.title.trim().length >= 4;

  const recoveryKey = `journal:studio:${edition.id}`;

  const saveDisabled = !writable || releasePending || !valid || status === "saving" || status === "conflict";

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
      setMessage(studioMessages.invalid_body);
      return;
    }
    if (!beginMutation()) return;
    setStatus("saving");
    setMessage("");
    try {
      const result = await sendStudioCommand({ action: "save", id: edition.id, revision, ...form,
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
      setMessage(studioErrorMessage(cause));
    } finally {
      endMutation();
    }
  }, [beginMutation, body, bodyReady, changedSections, dirty, edition.id, endMutation, form, metadataDirty, recoveryKey, revision, saved.summary, savedBody, status, summary, valid, writable]);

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

  return { form, setForm, body, setBody, savedBody, storedBlocks, lastSaved, revision, setRevision,
    status, setStatus, message, setMessage, recovery, recoveredText, recoveryKey, dirty,
    saveDisabled, beginMutation, endMutation, save, recover };
}
