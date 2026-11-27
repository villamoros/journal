"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";

import { postKinds, type CommunityLocale, type PostKind } from "@/modules/community/contracts";
import { CommunityBodyField, CommunityEntryCard, CommunityForm, CommunityPagination, CommunitySignIn, communityError, communityLabels, useCommunityData, type CommunityList } from "./community-interactions";

const kinds = {
  es: { conversation: "Conversaciones", question: "Preguntas", idea: "Ideas", resource: "Recursos" },
  en: { conversation: "Conversations", question: "Questions", idea: "Ideas", resource: "Resources" },
} as const;

export function CommunityFeed({ locale = "es" }: { locale?: CommunityLocale }) {
  const es = locale === "es";
  const copy = communityLabels[locale];
  const { userId, isLoaded } = useAuth();
  const [kind, setKind] = useState<PostKind | "">("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const query = new URLSearchParams({ locale, page: String(page) });
  if (kind) query.set("kind", kind);
  if (tag) query.set("tag", tag);
  const result = useCommunityData<CommunityList>(query.toString(), revision);
  const data = result?.data;
  const refresh = () => setRevision((value) => value + 1);

  return <>
    <div className="community-controls">
      <div className="community-tabs" aria-label={es ? "Tipos de publicación" : "Post types"}>
        {(["", ...postKinds] as const).map((value) => <button key={value} type="button"
          aria-pressed={kind === value} className={kind === value ? "active" : undefined}
          onClick={() => { setKind(value); setPage(1); }}>{value ? kinds[locale][value] : es ? "Todas" : "All"}</button>)}
      </div>
      <form className="community-tag-filter" onSubmit={(event) => {
        event.preventDefault();
        setTag(String(new FormData(event.currentTarget).get("tag") ?? "").trim());
        setPage(1);
      }}>
        <label>{es ? "Etiqueta" : "Tag"}<input name="tag" maxLength={24} /></label>
        <button type="submit" className="button secondary">{es ? "Filtrar" : "Filter"}</button>
      </form>
    </div>
    <div className="community-layout">
      <section className="community-posts" aria-label={es ? "Publicaciones" : "Posts"}>
        {tag ? <p>#{tag} <button className="button secondary" type="button" onClick={() => { setTag(""); setPage(1); }}>{es ? "Limpiar filtro" : "Clear filter"}</button></p> : null}
        {!result ? <p role="status">{copy.loading}</p> : result.error ? <p role="status">{communityError(locale, result.error)}</p> : null}
        {data?.entries.length === 0 ? <p className="archive-empty">{copy.empty}</p> : null}
        {data?.entries.map((entry) => <CommunityEntryCard locale={locale} entry={entry} key={entry.id} changed={refresh} href={`/${locale}/comunidad/${entry.id}`} />)}
        {data ? <CommunityPagination locale={locale} page={page} hasNext={data.hasNext} change={setPage} /> : null}
      </section>
      <aside className="community-sidebar">
        <section className="community-panel community-live-panel">
          <h2>{es ? "Inicia una conversación" : "Start a conversation"}</h2>
          {data && isLoaded ? userId ? <CommunityForm locale={locale} label={copy.publish}
            done={() => { setKind(""); setTag(""); setPage(1); refresh(); }}
            fields={<>
              <label>{es ? "Tipo" : "Type"}<select name="kind" defaultValue={kind || "conversation"}>{postKinds.map((value) => <option value={value} key={value}>{kinds[locale][value]}</option>)}</select></label>
              <label>{copy.title}<input name="title" minLength={4} maxLength={120} required /></label>
              <CommunityBodyField locale={locale} />
              <label>{es ? "Etiquetas (hasta 5, separadas por comas)" : "Tags (up to 5, comma-separated)"}<input name="tags" maxLength={124} /></label>
            </>}
            command={(form) => ({
              action: "publish", locale, kind: form.get("kind") as PostKind,
              title: String(form.get("title")), body: String(form.get("body")),
              tags: String(form.get("tags") ?? "").split(",").map((value) => value.trim()).filter(Boolean),
            })} /> : <CommunitySignIn locale={locale} /> : null}
        </section>
        <section className="community-panel community-live-panel">
          <h2>{es ? "Normas de comunidad" : "Community guidelines"}</h2>
          <p>{es ? "Debate con respeto. Evita el spam y no publiques datos personales ajenos. Usa Reportar para poner contenido en revisión." : "Disagree respectfully. Avoid spam and protect others’ personal information. Use Report to flag content for review."}</p>
        </section>
      </aside>
    </div>
  </>;
}
