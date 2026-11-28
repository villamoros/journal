import Link from "next/link";
import { z } from "zod";

import { StudioShell } from "@/components/studio-shell";
import { StudioNotice } from "@/components/studio-notice";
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
    {query.deleted === "1" && <StudioNotice variant="success" title="Edición eliminada de Hygraph" />}
    {!access.write && <StudioNotice variant="warning" title="Editorial en modo de consulta"
      action={<Link className="button secondary" href="/admin/configuracion#integraciones">Ver integraciones</Link>}>
      Configura el acceso de escritura en Hygraph para crear, editar y eliminar artículos.
    </StudioNotice>}
    <section className="studio-panel">
      <h2>{access.drafts ? "Ediciones de trabajo" : "Ediciones publicadas"}</h2>
      {search ? <p>Resultados para «{search}»</p> : null}
      {!result.available ? <StudioNotice variant="error" title="No se pudo consultar el catálogo"
        action={<a className="button secondary" href={href(page)}>Reintentar</a>}>Comprueba la conexión con Hygraph.</StudioNotice>
        : !result.data.entries.length ? <StudioNotice title={search ? "No encontramos ediciones" : page > 1 ? "No hay ediciones en esta página" : "El catálogo aún está vacío"}
          action={search || page > 1 ? <Link className="button secondary" href="/admin/editorial">Volver al listado</Link>
            : access.write ? <Link className="button secondary" href="/admin/editorial/nuevo">Crear primer borrador</Link> : undefined} />
        :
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
