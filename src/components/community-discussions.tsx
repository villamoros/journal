"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useState } from "react";

import type { CommunityEntry, CommunityLocale } from "@/modules/community/contracts";
import { CommunityBodyField, CommunityEntryCard, CommunityForm, CommunityPagination, CommunitySignIn, communityError, communityLabels, useCommunityData, type CommunityList } from "./community-interactions";

export function CommunityDiscussions({ locale, source }: {
  locale: CommunityLocale;
  source: { view: "thread"; id: string } | { view: "article"; slug: string } | { view: "mine" };
}) {
  const { userId, isLoaded } = useAuth();
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const es = locale === "es";
  const copy = communityLabels[locale];
  const query = new URLSearchParams({ view: source.view, locale, page: String(page) });
  if (source.view === "thread") query.set("id", source.id);
  if (source.view === "article") query.set("slug", source.slug);
  const result = useCommunityData<CommunityList & { thread?: CommunityEntry }>(query.toString(), revision, source.view !== "mine" || Boolean(userId));
  const data = result?.data;
  const refresh = () => setRevision((value) => value + 1);
  return <section className="community-discussions" aria-label={es ? "Discusión" : "Discussion"}>
    {source.view === "thread" ? <Link href={`/${locale}/comunidad`}>{es ? "Volver a Comunidad" : "Back to Community"}</Link> : null}
    {data?.thread?.articleSlug && <p><Link href={`/${data.thread.locale}/articulos/${data.thread.articleSlug}#comentarios`}>
      {es ? "Volver al artículo" : "Back to the article"}
    </Link></p>}
    {source.view === "article" ? <h2>{es ? "Comentarios" : "Comments"}</h2> : null}
    {!result ? <p role="status">{copy.loading}</p> : result.error ? <p role="status">{communityError(locale, result.error)}</p> : null}
    {data?.thread ? <CommunityEntryCard entry={data.thread} locale={locale} changed={refresh} /> : null}
    {data?.entries.length === 0 ? <p>{source.view === "thread" ? es ? "Aún no hay respuestas." : "There are no replies yet." : es ? "Aún no hay comentarios." : "There are no comments yet."}</p> : null}
    {data?.entries.map((entry) => <div key={entry.id}>
      <CommunityEntryCard locale={locale} entry={entry} changed={refresh}
        href={source.view === "mine" && entry.articleSlug ? `/${entry.locale}/articulos/${entry.articleSlug}` : undefined} />
      {entry.kind === "comment" && source.view === "article" && <Link className="button secondary" href={`/${locale}/comunidad/${entry.id}`} prefetch={false}>
        {entry.replyCount > 0 ? `${entry.replyCount} ${es ? "respuestas" : "replies"}` : copy.reply}
      </Link>}
    </div>)}
    {data ? <CommunityPagination locale={locale} page={page} hasNext={data.hasNext} change={setPage} /> : null}
    {data && source.view !== "mine" && isLoaded ? userId ? <CommunityForm locale={locale} label={source.view === "thread" ? copy.reply : copy.publish}
      fields={<CommunityBodyField locale={locale} />} done={() => { if (source.view === "article") setPage(1); refresh(); }}
      command={(form) => source.view === "thread"
        ? { action: "reply", threadId: source.id, body: String(form.get("body")) }
        : { action: "comment", locale, slug: source.slug, body: String(form.get("body")) }} /> : <CommunitySignIn locale={locale} /> : null}
  </section>;
}
