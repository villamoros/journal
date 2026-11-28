"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { readerArticleHref, type ReaderArticle } from "@/modules/reader/state";
import { accountAuthorizationHref } from "@/modules/privacy/contracts";
import { useReaderState } from "@/modules/reader/use-reader-state";
import { Bookmark, CheckSquare } from "./icons";

const labels = {
  es: { save: "Guardar artículo", saved: "Quitar de guardados", signIn: "Inicia sesión para guardar", error: "No se pudo guardar en tu cuenta.", finish: "Marcar como leído", finished: "Lectura completada" },
  en: { save: "Save article", saved: "Remove from saved", signIn: "Sign in to save", error: "Could not save to your account.", finish: "Mark as read", finished: "Reading completed" },
} as const;

export function SaveArticle({ article }: { article: ReaderArticle }) {
  const { state, isLoaded, userId, update, authorizationRequired } = useReaderState();
  const [error, setError] = useState(false);
  const copy = labels[article.locale];
  const saved = state.entries.some((entry) => entry.id === article.id && entry.savedAt !== undefined);

  if (!isLoaded) return null;
  if (!userId) return <Link href={`/sign-in?redirect_url=${encodeURIComponent(readerArticleHref(article))}`} className="button secondary"><Bookmark /> <span>{copy.signIn}</span></Link>;
  if (authorizationRequired) return <Link href={accountAuthorizationHref(readerArticleHref(article))} className="button secondary">
    {article.locale === "es" ? "Autorizar la cuenta para guardar" : "Authorize your account to save"}
  </Link>;

  return <>
    <button type="button" aria-label={saved ? copy.saved : copy.save} aria-pressed={saved} onClick={async () => {
      setError(!await update({ action: "article", article, saved: !saved }));
    }}><Bookmark /> <span>{saved ? copy.saved : copy.save}</span></button>
    {error ? <output role="status">{copy.error}</output> : null}
  </>;
}

export function ReadingTime({ minutes }: { minutes: number }) {
  const { state, userId } = useReaderState();
  return !userId || state.preferences.showReadingTime ? <>{minutes} min</> : null;
}

export function ReadingControls({ article, trackable }: { article: ReaderArticle; trackable: boolean }) {
  const { state, userId, available, update, authorizationRequired } = useReaderState();
  const [error, setError] = useState(false);
  const lastResumed = useRef<string | null>(null);
  const home = useRef<HTMLDivElement>(null);
  const progress = state.entries.find(({ id }) => id === article.id)?.progress ?? 0;
  const completed = progress === 100;
  const tracked = userId && available && trackable && state.preferences.trackReading && !completed;
  const copy = labels[article.locale];

  useEffect(() => {
    if (!userId || !progress || completed || !trackable) return;
    const resumeKey = `${userId}:${article.id}`;
    if (lastResumed.current === resumeKey || new URLSearchParams(window.location.search).get("resume") !== "1") return;
    const body = home.current?.closest(".article-body");
    if (!body) return;
    lastResumed.current = resumeKey;
    const bounds = body.getBoundingClientRect();
    const top = window.scrollY + bounds.top + bounds.height * progress / 100 - window.innerHeight * 0.65;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  }, [article.id, completed, progress, trackable, userId]);

  useEffect(() => {
    if (!tracked) return;
    const body = home.current?.closest(".article-body");
    if (!body) return;
    let timer: number | undefined;
    let checkpoint = 0;
    const flush = () => {
      if (checkpoint) void update({ action: "article", article, progress: checkpoint, automatic: true });
    };
    const schedule = () => {
      const bounds = body.getBoundingClientRect();
      if (bounds.top >= window.innerHeight * 0.65) return;
      const percent = Math.min(99, Math.round((window.innerHeight * 0.65 - bounds.top) / bounds.height * 100));
      if (percent <= checkpoint) return;
      checkpoint = percent;
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        flush();
      }, 1200);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pagehide", flush);
    };
  }, [article, tracked, update]);

  return <div className="reader-reading-controls" ref={home}>
    {userId && !authorizationRequired ? completed ? <p role="status">{copy.finished}</p> : <button className="button secondary" type="button" onClick={async () => {
      setError(!await update({ action: "article", article, progress: 100 }));
    }}><CheckSquare />{copy.finish}</button> : null}
    {error ? <p role="alert">{copy.error}</p> : null}
  </div>;
}
