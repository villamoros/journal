import { randomUUID } from "node:crypto";
import Link from "next/link";
import { StudioOperationForm } from "@/components/studio-operation-form";
import { StudioShell } from "@/components/studio-shell";
import { studioDay, studioMonth, monthPattern } from "@/modules/studio/dates";
import { deleteCalendarPlan, saveCalendarPlan } from "@/modules/studio/operations-actions";
import { editorialPlans } from "@/modules/studio/operations-store";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";
import { listScheduledMonth, plannedEditionIds } from "@/modules/studio/publication-schedule";

export const metadata = { title: "Calendario editorial — Journal Studio", robots: { index: false, follow: false } };
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const calendar = studioMonth(params.month);
  const start = `${calendar.month}-01`;
  const end = `${calendar.next}-01`;
  const startTime = new Date(`${start}T00:00:00-05:00`).toISOString();
  const endTime = new Date(`${end}T00:00:00-05:00`).toISOString();
  const [publications, plans, drafts, scheduled] = await Promise.all([
    loadStudioData(() => studioRepository().calendar(startTime, endTime)),
    loadStudioData(async () => editorialPlans(start, end)),
    studioAccess().drafts ? loadStudioData(() => studioRepository().calendarDrafts(startTime, endTime)) : null,
    loadStudioData(async () => {
      const [month, ids] = await Promise.all([listScheduledMonth(startTime, endTime), plannedEditionIds()]);
      return { month, ids };
    }),
  ]);
  const planItems = plans.available ? plans.data : [];
  const scheduledIds = new Set(scheduled.available ? scheduled.data.ids : []);
  const draftItems = drafts?.available ? drafts.data.filter((item) => !scheduledIds.has(item.id)) : [];
  const scheduleItems = scheduled.available ? scheduled.data.month : [];
  const events = [
    ...(publications.available ? publications.data.flatMap((entry) => entry.publishedAt ? [{
      id: entry.id, day: studioDay(new Date(entry.publishedAt)), title: entry.title, language: entry.language,
      href: `/${entry.language.toLowerCase()}/articulos/${entry.slug}`, status: "Publicado",
    }] : []) : []),
    ...draftItems.map((item) => ({ ...item, day: studioDay(new Date(item.updatedAt)), href: `/admin/editorial/${item.id}`, status: "Borrador" })),
    ...scheduleItems.map((item) => ({ id: item.edition_id, title: item.title, language: item.locale, day: studioDay(item.scheduled_at),
      href: `/admin/editorial/${item.edition_id}`, status: item.status === "failed" ? "Revisar programación" : "Programado" })),
    ...planItems.map((item) => ({ ...item, href: null, status: "Recordatorio" })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  const eventsByDay = Map.groupBy(events, (event) => event.day);
  const view = params.view === "lista" ? "lista" : "mes";
  const href = (month: string, mode = view) => `/admin/calendario?month=${month}&view=${mode}`;
  const renderEvent = (event: (typeof events)[number]) => <li className="studio-calendar-event" data-published={event.status === "Publicado"} key={`${event.id}:${event.status}`}>
    {event.href ? <Link href={event.href}>{event.title}</Link> : <span>{event.title}</span>}
    <small>{event.language.toUpperCase()} · {event.status}</small>
  </li>;
  return <StudioShell active="/admin/calendario" title="Calendario editorial" description="Publicaciones, borradores por fecha de guardado y ediciones programadas en hora de Bogotá."
    action={plans.available && <a className="button primary" href="#planificar">＋ Añadir recordatorio</a>}>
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
        {!drafts?.available && <p role="status">No se pudieron consultar los borradores de Hygraph.</p>}
        {!scheduled.available && <p role="status">No se pudieron consultar las publicaciones programadas.</p>}
        {view === "lista" ? events.length ? <ul className="studio-calendar-list">
          {events.map((event) => <li key={`${event.id}:${event.status}`}>
            <time dateTime={event.day}>{event.day}</time><ul>{renderEvent(event)}</ul>
          </li>)}
        </ul> : <p>{publications.available && plans.available ? "No hay publicaciones ni recordatorios para este mes." : "Las fuentes disponibles no devolvieron eventos para este mes."}</p> :
          <div className="studio-table-wrap">
            <table className="studio-calendar" aria-label={calendar.label}>
              <thead><tr>{weekdays.map((day) => <th scope="col" key={day}>{day}</th>)}</tr></thead>
              <tbody>{Array.from({ length: calendar.cells.length / 7 }, (_, week) =>
                <tr key={calendar.cells[week * 7]}>{calendar.cells.slice(week * 7, week * 7 + 7).map((day) =>
                  <td key={day} data-outside={!day.startsWith(calendar.month)}><time dateTime={day} aria-current={day === calendar.today ? "date" : undefined}>{Number(day.slice(-2))}</time>
                    <ul>{eventsByDay.get(day)?.map(renderEvent)}</ul></td>)}</tr>
              )}</tbody>
            </table>
          </div>}
      </section>
      <aside className="studio-side-stack">
        <section className="studio-panel"><h2>Resumen del mes</h2><dl className="studio-list">
          <div><dt>Ediciones publicadas · Hygraph</dt><dd>{publications.available ? publications.data.length : "No disponible"}</dd></div>
          <div><dt>Borradores · Hygraph</dt><dd>{drafts?.available ? draftItems.length : "No disponible"}</dd></div>
          <div><dt>Programadas · PostgreSQL</dt><dd>{scheduled.available ? scheduleItems.filter((item) => item.status === "pending").length : "No disponible"}</dd></div>
          <div><dt>Recordatorios · PostgreSQL</dt><dd>{plans.available ? planItems.length : "No disponible"}</dd></div>
        </dl></section>
        {plans.available && <section className="studio-panel" id="planificar">
          <h2>Nuevo recordatorio interno</h2>
          <StudioOperationForm key={calendar.month} action={saveCalendarPlan} label="Añadir al calendario">
            <input type="hidden" name="id" value={randomUUID()} />
            <label>Título<input name="title" required minLength={3} maxLength={150} /></label>
            <label>Fecha<input name="day" type="date" required defaultValue={calendar.today.startsWith(calendar.month) ? calendar.today : start} /></label>
            <label>Idioma<select name="language"><option value="es">Español</option><option value="en">English</option></select></label>
          </StudioOperationForm>
          <p className="studio-muted">Publica la edición desde Editorial cuando llegue la fecha.</p>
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
