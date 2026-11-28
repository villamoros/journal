"use client";

import { useState } from "react";

import type { ModerationItem } from "@/modules/community/contracts";
import { CommunityForm, CommunityPagination, communityError, useCommunityData } from "./community-interactions";
import { StudioNotice } from "./studio-notice";

export function CommunityModeration() {
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const result = useCommunityData<{ entries: ModerationItem[]; hasNext: boolean }>(`view=moderation&page=${page}`, revision);
  return <section className="community-discussions" aria-label="Cola de reportes">
    {!result ? <StudioNotice variant="loading" title="Cargando cola de moderación…" /> : result.error ?
      <StudioNotice variant="error" title="No se pudo cargar la cola"
        action={<button className="button secondary" type="button" onClick={() => setRevision((value) => value + 1)}>Reintentar</button>}>
        {communityError("es", result.error)}
      </StudioNotice> : null}
    {result?.data?.entries.length === 0 ? <StudioNotice title="La cola está al día" /> : null}
    {result?.data?.entries.map(({ entry, status, reports }) => <article className="community-live-entry" key={entry.id}>
      <h2>{entry.title ?? "Respuesta"}</h2>
      <p>{entry.authorName} · {status === "hidden" ? "Oculto" : "Visible"}</p>
      <p className="community-user-text">{entry.body}</p>
      {reports.length ? <ul aria-label="Motivos de reporte">{reports.map((report, index) => <li key={`${report.createdAt}-${index}`}>{report.reason}</li>)}</ul> : null}
      <CommunityForm locale="es" label="Registrar decisión"
        done={() => setRevision((value) => value + 1)}
        fields={<><label>Decisión<select name="decision">
          {status === "hidden" ? <option value="restore">Restaurar visibilidad</option> : <option value="hide">Ocultar contenido</option>}
          {reports.length ? <option value="dismiss">Desestimar reportes</option> : null}
        </select></label><label>Motivo de moderación<textarea name="reason" required minLength={5} maxLength={500} /></label></>}
        command={(form) => ({ action: "moderate", id: entry.id, reason: String(form.get("reason")), decision: form.get("decision") as "hide" | "restore" | "dismiss" })} />
    </article>)}
    {result?.data ? <CommunityPagination locale="es" page={page} hasNext={result.data.hasNext} change={setPage} /> : null}
  </section>;
}
