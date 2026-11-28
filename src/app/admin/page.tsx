import Link from "next/link";

import { StudioMetrics } from "@/components/studio-metrics";
import { StudioShell } from "@/components/studio-shell";
import { StudioNotice } from "@/components/studio-notice";
import { studioDay, studioMonth } from "@/modules/studio/dates";
import { studioActivity, studioReaderCount } from "@/modules/studio/operations-data";
import { editorialPlans } from "@/modules/studio/operations-store";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Journal Studio", robots: { index: false, follow: false } };

export default async function Page() {
  await requireStudioPageOwner();
  const access = studioAccess();
  const stage = access.drafts ? "DRAFT" : "PUBLISHED";
  const calendar = studioMonth(undefined);
  const [published, recent, readers, community, agenda] = await Promise.all([
    loadStudioData(() => studioRepository().list({ stage: "PUBLISHED", page: 1, search: "" })),
    access.drafts ? loadStudioData(() => studioRepository().list({ stage, page: 1, search: "" })) : null,
    loadStudioData(studioReaderCount),
    loadStudioData(() => studioActivity(Date.parse(`${calendar.today}T00:00:00-05:00`) - 6 * 86_400_000)),
    loadStudioData(async () => (await editorialPlans(studioDay(), `${calendar.next}-01`)).slice(0, 5)),
  ]);
  const list = recent ?? published;
  return <StudioShell active="/admin" title="Panel de control" description="Publicaciones, ediciones y trabajo editorial de Villamoros Journal."
    action={<Link href="/admin/editorial/nuevo" className="button primary">＋ Nuevo artículo</Link>}>
    <StudioMetrics items={[
      { label: "Ediciones publicadas", value: published.available ? published.data.total : undefined },
      { label: "Ediciones de trabajo", value: recent?.available ? recent.data.total : undefined },
      { label: "Reportes abiertos", value: community.available ? community.data.pending : undefined },
      { label: "Cuentas registradas", value: readers.available ? readers.data : undefined },
    ]} />
    <div className="studio-work-area">
    <section className="studio-panel">
      <div className="studio-panel-heading"><h2>Ediciones recientes</h2><Link href="/admin/editorial">Abrir editorial →</Link></div>
      {!list.available ? <StudioNotice variant="error" title="No se pudieron cargar las ediciones"
        action={<Link className="button secondary" href="/admin/configuracion#integraciones">Ver integraciones</Link>} />
        : !list.data.entries.length ? <StudioNotice title="Aún no hay ediciones disponibles"
          action={access.write ? <Link className="button secondary" href="/admin/editorial/nuevo">Crear primer borrador</Link> : undefined} /> :
        <ul className="studio-list">{list.data.entries.slice(0, 6).map((entry) => <li key={entry.id}>
          <Link href={access.drafts ? `/admin/editorial/${entry.id}` : `/${entry.language.toLowerCase()}/articulos/${entry.slug}`}>{entry.title}</Link><small>{entry.language.toUpperCase()}</small>
        </li>)}</ul>}
    </section>
    <aside className="studio-side-stack">
      <section className="studio-panel"><div className="studio-panel-heading"><h2>Agenda editorial</h2><Link href="/admin/calendario">Ver calendario →</Link></div>
        {agenda.available ? agenda.data.length ? <ul className="studio-list">{agenda.data.map((item) => <li key={item.id}>
          <span>{item.title}</span><time dateTime={item.day}>{item.day}</time>
        </li>)}</ul> : <p>Aún no hay planes para el resto del mes.</p> : <p>La planificación editorial no está disponible.</p>}
      </section>
      <section className="studio-panel"><h2>Integraciones</h2><dl className="studio-list">
        <div><dt>Clerk</dt><dd>{readers.available ? "Directorio consultado" : "No disponible"}</dd></div>
        <div><dt>Hygraph</dt><dd>{published.available ? "Catálogo consultado" : "No disponible"}</dd></div>
        <div><dt>Brevo</dt><dd>{process.env.BREVO_API_KEY?.trim() ? "Credencial configurada" : "Pendiente"}</dd></div>
      </dl><Link href="/admin/configuracion">Ver configuración →</Link></section>
    </aside>
    </div>
  </StudioShell>;
}
