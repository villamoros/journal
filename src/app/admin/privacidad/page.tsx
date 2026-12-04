import Link from "next/link";
import { StudioShell } from "@/components/studio-shell";
import { StudioNotice } from "@/components/studio-notice";
import { privacyRepository } from "@/modules/privacy/repository";
import { loadStudioData, requireStudioPageOwner } from "@/modules/studio/service";

export const metadata = { title: "Registro de privacidad — Journal Studio", robots: { index: false, follow: false } };
const date = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "medium" });
const decisions: Record<string, string> = { authorized: "Autorización y términos", functional: "Aceptó funcionales", essential: "Sólo esenciales" };
const surfaces: Record<string, string> = { banner: "Aviso de cookies", preferences: "Preferencias de cookies", "account-form": "Formulario de cuenta" };

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; scope?: string }> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const current = Number(params.page);
  const page = Number.isInteger(current) && current > 0 && current <= 1000 ? current : 1;
  const scope = params.scope === "account" || params.scope === "cookies" ? params.scope : undefined;
  const href = (filter?: typeof scope, number = 1) => `/admin/privacidad?${new URLSearchParams({ page: String(number), ...(filter && { scope: filter }) })}`;
  const [result, suppressions] = await Promise.all([
    loadStudioData(() => privacyRepository().list(page, scope)),
    loadStudioData(() => privacyRepository().recentSuppressions()),
  ]);
  return <StudioShell active="/admin/privacidad" title="Registro de privacidad" description="Consulta las decisiones de cookies y autorizaciones de cuenta. Horario de Bogotá.">
    <nav className="studio-tabs" aria-label="Filtrar registros">
      <Link href={href()} aria-current={!scope ? "page" : undefined}>Todos</Link>
      <Link href={href("cookies")} aria-current={scope === "cookies" ? "page" : undefined}>Cookies</Link>
      <Link href={href("account")} aria-current={scope === "account" ? "page" : undefined}>Cuenta</Link>
    </nav>
    <section className="studio-panel">
      <h2>Comprobantes</h2><p className="studio-muted">Los visitantes sin cuenta se identifican con un código del navegador. Los registros no incluyen IP ni agente de usuario.</p>
      {!result.available ? <StudioNotice variant="error" title="No se pudo consultar el registro"
        action={<a className="button secondary" href={href(scope, page)}>Reintentar</a>} /> : !result.data.entries.length ?
        <StudioNotice title="Aún no hay comprobantes en esta vista" /> : <div className="studio-table-wrap"><table className="studio-table">
          <thead><tr><th scope="col">Fecha y hora</th><th scope="col">Decisión</th><th scope="col">Medio</th><th scope="col">Versión</th><th scope="col">Cuenta o navegador</th><th scope="col">Comprobante</th></tr></thead>
          <tbody>{result.data.entries.map((entry) => <tr key={entry.id}>
            <td><time dateTime={entry.recorded_at.toISOString()}>{date.format(entry.recorded_at)}</time></td>
            <td>{decisions[entry.decision]}</td><td>{surfaces[entry.surface]} · {entry.locale.toUpperCase()}</td><td>{entry.version}</td>
            <td>{entry.detached ? "Cuenta desvinculada" : entry.clerk_user_id ?? `Navegador ${entry.browser}`}</td><td><code>{entry.id}</code></td>
          </tr>)}</tbody>
        </table></div>}
      {result.available && (page > 1 || result.data.hasNext) && <nav aria-label="Paginación de comprobantes" className="studio-pagination">
        {page > 1 && <Link href={href(scope, page - 1)}>← Anterior</Link>}<span>Página {page}</span>
        {page < 1000 && result.data.hasNext && <Link href={href(scope, page + 1)}>Siguiente →</Link>}
      </nav>}
    </section>
    <section className="studio-panel">
      <h2>Supresiones recientes</h2>
      <p className="studio-muted">Últimos 25 eventos procesados tras la eliminación en Clerk.</p>
      {!suppressions.available ? <StudioNotice variant="error" title="No se pudo consultar la trazabilidad" /> :
        !suppressions.data.length ? <StudioNotice title="Aún no hay supresiones registradas" /> :
        <div className="studio-table-wrap"><table className="studio-table">
          <thead><tr><th scope="col">Recibido</th><th scope="col">Evento</th><th scope="col">Bibliotecas eliminadas</th>
            <th scope="col">Aportes retirados</th><th scope="col">Comprobantes desvinculados</th></tr></thead>
          <tbody>{suppressions.data.map((event) => <tr key={event.reference}>
            <td><time dateTime={event.received_at.toISOString()}>{date.format(event.received_at)}</time></td>
            <td><code>{event.reference}</code></td><td>{event.reader_states}</td><td>{event.entries}</td><td>{event.receipts}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </StudioShell>;
}
