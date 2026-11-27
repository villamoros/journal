import Link from "next/link";
import { StudioMetrics } from "@/components/studio-metrics";
import { StudioShell } from "@/components/studio-shell";
import { studioDay, studioDateLabel } from "@/modules/studio/dates";
import { studioActivity, studioReaderCount } from "@/modules/studio/operations-data";
import { loadStudioData, requireStudioPageOwner, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Analítica — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const days = params.days === "7" ? 7 : params.days === "90" ? 90 : 30;
  const today = studioDay();
  const start = Date.parse(`${today}T00:00:00-05:00`) - (days - 1) * 86_400_000;
  const [activity, readers, published] = await Promise.all([
    loadStudioData(() => studioActivity(start)), loadStudioData(studioReaderCount),
    loadStudioData(() => studioRepository().list({ stage: "PUBLISHED", page: 1, search: "" })),
  ]);
  const records = activity.available ? activity.data.daily : undefined;
  const totals = records?.reduce((sum, row) => ({ comments: sum.comments + row.comments, replies: sum.replies + row.replies, threads: sum.threads + row.threads }), { comments: 0, replies: 0, threads: 0 });
  const data = new Map(records?.map((row) => [row.day, row.comments + row.replies + row.threads]));
  const peak = Math.max(1, ...data.values());
  return <StudioShell active="/admin/analitica" title="Analítica" description="Consulta el catálogo, el tamaño de la audiencia y la participación registrada en el Journal.">
    <nav className="studio-tabs" aria-label="Periodo de actividad">{[7, 30, 90].map((range) =>
      <Link key={range} href={`/admin/analitica?days=${range}`} aria-current={range === days ? "page" : undefined}>{range} días</Link>)}</nav>
    <StudioMetrics items={[
      { label: "Cuentas registradas", value: readers.available ? readers.data : undefined, caption: "Total · Clerk" },
      { label: "Ediciones publicadas", value: published.available ? published.data.total : undefined, caption: "Total · Hygraph" },
      { label: "Comentarios visibles", value: totals?.comments, caption: `Últimos ${days} días` },
      { label: "Respuestas visibles", value: totals?.replies, caption: `Últimos ${days} días` },
      { label: "Conversaciones visibles", value: totals?.threads, caption: `Últimos ${days} días` },
    ]} />
    <div className="studio-work-area">
      <section className="studio-panel"><h2>Participación en la comunidad</h2>
        {!records ? <p>No se pudo consultar el registro de la comunidad.</p> : !records.length ? <p>No hubo actividad visible en este periodo.</p> :
          <div className="studio-table-wrap"><ol className="studio-chart" aria-label="Aportes visibles por día">
            {Array.from({ length: days }, (_, i) => {
              const timestamp = start + i * 86_400_000;
              const day = studioDay(timestamp);
              const count = data.get(day) ?? 0;
              const label = `${studioDateLabel(timestamp)} · ${count}`;
              return <li key={day} title={label} aria-label={label}><span aria-hidden="true" style={{ blockSize: `${(count / peak) * 100}%` }} /></li>;
            })}
          </ol></div>}
        <details><summary>Datos diarios</summary><ul className="studio-list">{records?.map((row) => <li key={row.day}><time dateTime={row.day}>{row.day}</time>
          <span>{row.comments} comentarios · {row.replies} respuestas · {row.threads} conversaciones</span></li>)}</ul></details>
      </section>
      <aside className="studio-panel"><h2>Cobertura de datos</h2><dl className="studio-list">
        <div><dt>Clerk</dt><dd>{readers.available ? "Consultado" : "No disponible"}</dd></div>
        <div><dt>Hygraph</dt><dd>{published.available ? "Consultado" : "No disponible"}</dd></div>
        <div><dt>Comunidad</dt><dd>{activity.available ? "Consultada" : "No disponible"}</dd></div>
      </dl><p className="studio-muted">Lecturas, tráfico, países y dispositivos requieren una fuente de analítica del sitio.</p></aside>
    </div>
  </StudioShell>;
}
