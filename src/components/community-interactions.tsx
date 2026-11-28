"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import type { CommunityCommandInput, CommunityEntry, CommunityLocale } from "@/modules/community/contracts";
import { accountAuthorizationHref } from "@/modules/privacy/contracts";

type Result<T> = { data: T; error?: never } | { data?: never; error: string };

export function useCommunityData<T>(query: string, revision = 0, active = true) {
  const { isLoaded, userId } = useAuth();
  const key = `${userId ?? "anonymous"}:${revision}:${query}`;
  const [result, setResult] = useState<{ key: string; value: Result<T> }>();

  useEffect(() => {
    if (!isLoaded || !active) return;
    const controller = new AbortController();
    void fetch(`/api/community?${query}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (controller.signal.aborted) return;
        const value = response.ok ? { data: json as T } : { error: String(json.error || "community_unavailable") };
        setResult({ key, value });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ key, value: { error: "community_unavailable" } });
      });
    return () => controller.abort();
  }, [active, isLoaded, key, query]);

  return active && isLoaded && result?.key === key ? result.value : undefined;
}

export type CommunityList = { entries: CommunityEntry[]; hasNext: boolean };

export const communityLabels = {
  es: {
    loading: "Cargando…", empty: "Aún no hay publicaciones.", signIn: "Iniciar sesión para participar",
    body: "Contenido", title: "Título", edit: "Editar", remove: "Retirar", confirmRemove: "Retirar esta publicación",
    report: "Reportar", reason: "Motivo", sendReport: "Enviar reporte", saved: "Cambios guardados.", reported: "Reporte enviado.",
    save: "Guardar cambios", publish: "Publicar", reply: "Responder", next: "Siguiente", previous: "Anterior",
    failure: "No se pudo completar la acción.", offline: "La comunidad no está disponible en este momento.",
    duplicate: "Ya se recibió un contenido igual o un reporte para esta publicación.", expired: "La ventana de edición de 15 minutos terminó.",
    limited: "Espera un minuto antes de volver a participar.", missing: "Esta publicación ya no está disponible.",
  },
  en: {
    loading: "Loading…", empty: "There are no posts yet.", signIn: "Sign in to participate",
    body: "Content", title: "Title", edit: "Edit", remove: "Remove", confirmRemove: "Remove this entry",
    report: "Report", reason: "Reason", sendReport: "Send report", saved: "Changes saved.", reported: "Report sent.",
    save: "Save changes", publish: "Publish", reply: "Reply", next: "Next", previous: "Previous",
    failure: "The action could not be completed.", offline: "The community is currently unavailable.",
    duplicate: "This content was already submitted or this entry was already reported.", expired: "The 15-minute editing window has closed.",
    limited: "Wait a minute before trying again.", missing: "This entry is no longer available.",
  },
} as const;

export function communityError(locale: CommunityLocale, error: string) {
  const copy = communityLabels[locale];
  if (error === "duplicate_entry" || error === "already_reported") return copy.duplicate;
  if (error === "rate_limited") return copy.limited;
  if (error === "edit_window_closed") return copy.expired;
  if (error === "entry_missing" || error === "article_missing" || error === "thread_missing") return copy.missing;
  if (error.endsWith("_unavailable")) return copy.offline;
  return copy.failure;
}

export function CommunitySignIn({ locale }: { locale: CommunityLocale }) {
  const path = usePathname();
  return <Link href={`/sign-in?redirect_url=${encodeURIComponent(path)}`} className="button secondary">{communityLabels[locale].signIn}</Link>;
}

export function CommunityForm({ locale, label, fields, command, done, success }: {
  locale: CommunityLocale;
  label: string;
  fields?: ReactNode;
  command: (data: FormData) => CommunityCommandInput;
  done?: (id: string) => void;
  success?: string;
}) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string; authorization?: boolean }>();
  const path = usePathname();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await fetch("/api/community", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(command(new FormData(form))),
      });
      const json = await response.json();
      if (!response.ok) {
        if (response.status === 428 && json.error === "privacy_authorization_required") setFeedback({ authorization: true });
        else setFeedback({ error: communityError(locale, String(json.error || "")) });
        return;
      }
      form.reset();
      setFeedback({ success: success ?? communityLabels[locale].saved });
      done?.(String(json.id));
    } catch {
      setFeedback({ error: communityLabels[locale].failure });
    } finally {
      setPending(false);
    }
  }

  return <form className="community-form" onSubmit={submit}>
    <fieldset disabled={pending}>{fields}<button type="submit" className="button primary">{label}</button></fieldset>
    {feedback?.error ? <p role="alert">{feedback.error}</p> : null}
    {feedback?.authorization && <p role="alert"><Link className="community-thread-link" href={accountAuthorizationHref(path)}>
      {locale === "es" ? "Autoriza el tratamiento de tu cuenta para participar." : "Authorize processing of your account data to participate."}
    </Link></p>}
    {feedback?.success ? <p role="status">{feedback.success}</p> : null}
  </form>;
}

export function CommunityBodyField({ locale, value }: { locale: CommunityLocale; value?: string }) {
  return <label>{communityLabels[locale].body}<textarea name="body" rows={4} minLength={3} maxLength={4000} required defaultValue={value} /></label>;
}

export function CommunityEntryCard({ entry, locale, changed, href }: {
  entry: CommunityEntry; locale: CommunityLocale; changed: () => void; href?: string;
}) {
  const copy = communityLabels[locale];
  const reply = !entry.title && entry.kind === "reply";
  const date = new Date(entry.createdAt);
  return <article className="community-live-entry">
    {entry.title ? <h2 lang={entry.locale}>{href ? <Link href={href}>{entry.title}</Link> : entry.title}</h2> : null}
    <p className="community-entry-meta">{entry.authorName} · <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date)}</time>{entry.editedAt ? (locale === "es" ? " · Editado" : " · Edited") : ""}</p>
    <p className="community-user-text" lang={entry.locale}>{entry.body}</p>
    {entry.tags.length ? <div className="community-tags">{entry.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div> : null}
    {href && !reply && entry.kind !== "comment" ? <Link className="community-thread-link" href={href}>{entry.replyCount} {locale === "es" ? "respuestas" : "replies"}</Link> : null}
    <div className="community-entry-actions">
      {entry.canEdit ? <details><summary>{copy.edit}</summary><CommunityForm key={entry.editedAt ?? entry.createdAt} locale={locale} label={copy.save} done={changed}
        fields={<>
          {entry.title && entry.kind !== "comment" ? <label>{copy.title}<input name="title" minLength={4} maxLength={120} required defaultValue={entry.title} /></label> : null}
          <CommunityBodyField locale={locale} value={entry.body} />
        </>}
        command={(data) => ({ action: "edit", id: entry.id, title: data.has("title") ? String(data.get("title")) : undefined, body: String(data.get("body")) })} /></details> : null}
      {entry.canRemove ? <details><summary>{copy.remove}</summary><CommunityForm locale={locale} label={copy.confirmRemove} done={changed} command={() => ({ action: "remove", id: entry.id })} /></details> : null}
      {entry.canReport ? <details><summary>{copy.report}</summary><CommunityForm locale={locale} label={copy.sendReport} success={copy.reported}
        fields={<label>{copy.reason}<textarea name="reason" minLength={5} maxLength={500} required /></label>}
        command={(data) => ({ action: "report", id: entry.id, reason: String(data.get("reason")) })} /></details> : null}
    </div>
  </article>;
}

export function CommunityPagination({ locale, page, hasNext, change }: { locale: CommunityLocale; page: number; hasNext: boolean; change: (next: number) => void }) {
  const copy = communityLabels[locale];
  if (page === 1 && !hasNext) return null;
  return <div className="community-paging">
    <button type="button" className="button secondary" disabled={page === 1} onClick={() => change(page - 1)}>{copy.previous}</button>
    <span>{page}</span>
    <button type="button" className="button secondary" disabled={!hasNext} onClick={() => change(page + 1)}>{copy.next}</button>
  </div>;
}
