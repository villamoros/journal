import Link from "next/link";
import { StudioMetrics } from "@/components/studio-metrics";
import { StudioShell } from "@/components/studio-shell";
import { studioDateLabel } from "@/modules/studio/dates";
import { readerPageSize, studioReaders, type ReaderFilter } from "@/modules/studio/operations-data";
import { loadStudioData, requireStudioPageOwner } from "@/modules/studio/service";

export const metadata = { title: "Lectores — Journal Studio", robots: { index: false, follow: false } };
const filters = { all: "Todos los lectores", active: "Activos", new: "Nuevos" } satisfies Record<ReaderFilter, string>;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter = params.filter === "active" || params.filter === "new" ? params.filter : "all";
  const requestPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isInteger(requestPage) && requestPage >= 1 && requestPage <= 500 ? requestPage : 1;
  const result = await loadStudioData(() => studioReaders(query, filter, page));
  const link = (view: ReaderFilter, next = 1) => `/admin/lectores?${new URLSearchParams({ q: query, filter: view, page: String(next) })}`;
  return <StudioShell active="/admin/lectores" title="Lectores" description="Consulta los lectores registrados y la actividad de sus cuentas.">
    <StudioMetrics items={[{ label: "Cuentas registradas", value: result.available ? result.data.total : undefined, source: "Clerk", caption: "Total del directorio" }]} />
    <div className="studio-work-area">
      <section className="studio-panel">
        <nav className="studio-tabs" aria-label="Filtrar lectores">
          {(Object.entries(filters) as [ReaderFilter, string][]).map(([key, label]) =>
            <Link href={link(key)} aria-current={key === filter ? "page" : undefined} key={key}>{label}</Link>)}
        </nav>
        <form className="studio-toolbar" action="/admin/lectores">
          <input type="hidden" name="filter" value={filter} />
          <label>Buscar por nombre o correo<input name="q" type="search" defaultValue={query} maxLength={100} /></label>
          <button className="button secondary">Buscar</button>
        </form>
        {!result.available ? <p role="status">No se pudo consultar el directorio de Clerk.</p> :
          !result.data.readers.length ? <p>No hay cuentas para esta búsqueda.</p> :
            <div className="studio-table-wrap"><table className="studio-table">
              <thead><tr><th scope="col">Lector</th><th scope="col">Registro</th><th scope="col">Última actividad</th><th scope="col">Estado</th></tr></thead>
              <tbody>{result.data.readers.map((reader) => <tr key={reader.id}>
                <td><div className="studio-reader"><span className="studio-initial" aria-hidden="true">{reader.name.charAt(0).toUpperCase()}</span><div>
                  <strong>{reader.name}</strong>{reader.owner && <small>Propietario</small>}{reader.email && <small>{reader.email}</small>}
                </div></div></td>
                <td>{studioDateLabel(reader.createdAt)}</td><td>{reader.lastActiveAt ? studioDateLabel(reader.lastActiveAt) : "—"}</td>
                <td><span className="studio-tag" data-active={reader.state === "Activa"}>{reader.state}</span></td>
              </tr>)}</tbody>
            </table></div>}
        {result.available && (page > 1 || result.data.hasNext) && <nav aria-label="Paginación de lectores" className="studio-pagination">
          {page > 1 && <Link href={link(filter, page - 1)}>← Anterior</Link>}
          <span>Página {page}{result.data.readers.length > 0 ? ` · ${(page - 1) * readerPageSize + 1}–${(page - 1) * readerPageSize + result.data.readers.length}` : ""}</span>
          {page < 500 && result.data.hasNext && <Link href={link(filter, page + 1)}>Siguiente →</Link>}
        </nav>}
      </section>
      <aside className="studio-panel"><h2>Actividad de las cuentas en Clerk</h2><dl className="studio-list">
        <div><dt>Activos</dt><dd>Actividad en los últimos 30 días</dd></div>
        <div><dt>Nuevos</dt><dd>Registro en los últimos 30 días</dd></div>
      </dl><p className="studio-muted">El progreso de lectura se guarda en la cuenta de cada lector.</p></aside>
    </div>
  </StudioShell>;
}
