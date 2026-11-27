import { randomUUID } from "node:crypto";
import Link from "next/link";
import { StudioOperationForm } from "@/components/studio-operation-form";
import { StudioShell } from "@/components/studio-shell";
import { studioDay, studioMonth, monthPattern } from "@/modules/studio/dates";
import { deleteCalendarPlan, saveCalendarPlan } from "@/modules/studio/operations-actions";
import { editorialPlans } from "@/modules/studio/operations-store";
import { loadStudioData, requireStudioPageOwner, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Calendario editorial — Journal Studio", robots: { index: false, follow: false } };
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const calendar = studioMonth(params.month);
  const start = `${calendar.month}-01`;
  const end = `${calendar.next}-01`;
  const [publications, plans] = await Promise.all([
    loadStudioData(() => studioRepository().list({ stage: "PUBLISHED", page: 1, search: "", publishedRange: {
      start: new Date(`${start}T00:00:00-05:00`).toISOString(), end: new Date(`${end}T00:00:00-05:00`).toISOString(),
    } })),
    loadStudioData(async () => editorialPlans(start, end)),
  ]);
  const planItems = plans.available ? plans.data : [];
  const events = [
    ...(publications.available ? publications.data.entries.flatMap((entry) => entry.publishedAt ? [{
      id: entry.id, day: studioDay(new Date(entry.publishedAt)), title: entry.title, language: entry.language,
      href: `/${entry.language.toLowerCase()}/articulos/${entry.slug}`,
    }] : []) : []),
    ...planItems.map((item) => ({ ...item, href: null })),
  ];
  const view = params.view === "lista" ? "lista" : "mes";
  const href = (month: string, mode = view) => `/admin/calendario?month=${month}&view=${mode}`;
  const renderEvent = (event: (typeof events)[number]) => <li className="studio-calendar-event" data-published={Boolean(event.href)} key={`${event.id}:${Boolean(event.href)}`}>
    {event.href ? <Link href={event.href}>{event.title}</Link> : <span>{event.title}</span>}
    <small>{event.language.toUpperCase()} · {event.href ? "Publicado" : "Planificado"}</small>
  </li>;
  return <StudioShell active="/admin/calendario" title="Calendario editorial" description="Organiza las próximas publicaciones y consulta el historial en hora de Bogotá."
    action={plans.available && <a className="button primary" href="#planificar">＋ Planificar publicación</a>}>
    <div className="studio-work-area">
      <section className="studio-panel">
        <div className="studio-panel-heading studio-calendar-toolbar">
          <nav className="studio-tabs" aria-label="Vista del calendario">
            <Link href={href(calendar.month, "mes")} aria-current={view === "mes" ? "page" : undefined}>Calendario</Link>
            <Link href={href(calendar.month, "lista")} aria-current={view === "lista" ? "page" : undefined}>Lista</Link>
          </nav>
          <nav className="studio-pagination" aria-label="Navegación mensual">
            <Link href={href(calendar.today.slice(0, 7))}>Hoy</Link>
            {monthPattern.test(calendar.previous) && <Link href={href(calendar.previous)} aria-label="Mes anterior">←</Link>}
            <strong className="studio-month">{calendar.label}</strong>
            {monthPattern.test(calendar.next) && <Link href={href(calendar.next)} aria-label="Mes siguiente">→</Link>}
          </nav>
        </div>
        {!publications.available && <p role="status">No se pudieron consultar las publicaciones de Hygraph.</p>}
        {!plans.available && <p role="status">La planificación editorial no está disponible.</p>}
        {publications.available && publications.data.total > 100 && <p>El calendario muestra las 100 publicaciones más recientes de este mes.</p>}
        {view === "lista" ? events.length ? <ul className="studio-calendar-list">
          {events.sort((a, b) => a.day.localeCompare(b.day)).map((event) => <li key={`${event.id}:${Boolean(event.href)}`}>
            <time dateTime={event.day}>{event.day}</time><ul>{renderEvent(event)}</ul>
          </li>)}
        </ul> : <p>No hay publicaciones ni planes para este mes.</p> :
          <div className="studio-table-wrap">
            <table className="studio-calendar" aria-label={calendar.label}>
              <thead><tr>{weekdays.map((day) => <th scope="col" key={day}>{day}</th>)}</tr></thead>
              <tbody>{Array.from({ length: calendar.cells.length / 7 }, (_, week) =>
                <tr key={calendar.cells[week * 7]}>{calendar.cells.slice(week * 7, week * 7 + 7).map((day) =>
                  <td key={day} data-outside={!day.startsWith(calendar.month)}><time dateTime={day} aria-current={day === calendar.today ? "date" : undefined}>{Number(day.slice(-2))}</time>
                    <ul>{events.filter((event) => event.day === day).map(renderEvent)}</ul></td>)}</tr>
              )}</tbody>
            </table>
          </div>}
      </section>
      <aside className="studio-side-stack">
        <section className="studio-panel"><h2>Resumen del mes</h2><dl className="studio-list">
          <div><dt>Ediciones publicadas</dt><dd>{publications.available ? publications.data.total : "—"}</dd></div>
          <div><dt>Planes editoriales</dt><dd>{plans.available ? planItems.length : "—"}</dd></div>
        </dl></section>
        {plans.available && <section className="studio-panel" id="planificar">
          <h2>Planificar publicación</h2>
          <StudioOperationForm key={calendar.month} action={saveCalendarPlan} label="Añadir al calendario">
            <input type="hidden" name="id" value={randomUUID()} />
            <label>Título<input name="title" required minLength={3} maxLength={150} /></label>
            <label>Fecha<input name="day" type="date" required defaultValue={calendar.today.startsWith(calendar.month) ? calendar.today : start} /></label>
            <label>Idioma<select name="language"><option value="es">Español</option><option value="en">English</option></select></label>
          </StudioOperationForm>
          <p className="studio-muted">Los planes son recordatorios editoriales internos.</p>
        </section>}
        {planItems.length > 0 && <section className="studio-panel"><h2>Gestionar planes</h2><ul className="studio-list">
          {planItems.map((item) => <li key={item.id}><span>{item.title}</span><form action={deleteCalendarPlan}>
            <input type="hidden" name="id" value={item.id} /><input type="hidden" name="month" value={calendar.month} />
            <button className="button secondary" aria-label={`Quitar plan: ${item.title}`}>Quitar</button>
          </form></li>)}
        </ul></section>}
      </aside>
    </div>
  </StudioShell>;
}
