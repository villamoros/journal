import Link from "next/link";
import { z } from "zod";

import { StudioShell } from "@/components/studio-shell";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Editorial — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; deleted?: string }> }) {
  await requireStudioPageOwner();
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = z.coerce.number().int().min(1).max(1000).safeParse(query.page ?? 1).data ?? 1;
  const access = studioAccess();
  const stage = access.drafts ? "DRAFT" : "PUBLISHED";
  const result = await loadStudioData(() => studioRepository().list({ stage, page, search }));
  const href = (next: number) => `/admin/editorial?${new URLSearchParams({ page: String(next), q: search })}`;
  return <StudioShell active="/admin/editorial" title="Editorial" description="Busca ediciones y abre su ficha para editarlas."
    action={<Link className="button primary" href="/admin/editorial/nuevo">＋ Nuevo artículo</Link>}>
    {query.deleted === "1" && <p className="studio-panel" role="status">Edición eliminada de Hygraph.</p>}
    {!access.write && <p className="studio-panel" role="status">Edición en modo de consulta. Configura <code>HYGRAPH_STUDIO_API_TOKEN</code> para crear, editar y eliminar artículos. <Link href="/admin/configuracion#integraciones">Ver integraciones →</Link></p>}
    <section className="studio-panel">
      <h2>{access.drafts ? "Ediciones de trabajo" : "Ediciones publicadas"}</h2>
      {search ? <p>Resultados para «{search}»</p> : null}
      {!result.available ? <p role="status">No se pudo consultar el catálogo editorial.</p> : !result.data.entries.length ? <p>No hay ediciones para mostrar.</p> :
        <ul className="studio-list">{result.data.entries.map((entry) => <li key={entry.id}>
          <div><strong>{entry.title}</strong><br /><small>{entry.language.toUpperCase()} · {access.drafts ? "Versión de trabajo" : "Publicada"}</small></div>
          <Link className="button secondary" href={access.drafts ? `/admin/editorial/${entry.id}` : `/${entry.language.toLowerCase()}/articulos/${entry.slug}`}
            aria-label={`${access.write ? "Editar" : "Ver"} ${entry.title}`}>{access.write ? "Editar" : "Ver"}</Link>
        </li>)}</ul>}
      {page > 1 || (result.available && page * result.data.pageSize < result.data.total) ? <nav className="studio-pagination" aria-label="Paginación">
        {page > 1 ? <Link href={href(page - 1)}>Anterior</Link> : null}
        <span>Página {page}</span>
        {result.available && page * result.data.pageSize < result.data.total ? <Link href={href(page + 1)}>Siguiente</Link> : null}
      </nav> : null}
    </section>
  </StudioShell>;
}
