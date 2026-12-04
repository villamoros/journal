"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { studioErrorMessage } from "@/modules/studio/client";

export type ScheduleView = { at: string; status: "pending" | "failed"; stale: boolean; error: string | null };

export function StudioSchedule({ id, locale, slug, revision, schedule, disabled, hasBody, workerConfigured }: {
  id: string; locale: "es" | "en"; slug: string; revision: string; schedule?: ScheduleView; disabled: boolean; hasBody: boolean;
  workerConfigured: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function change(action: "schedule" | "cancel", at?: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/studio/schedule", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(action === "cancel" ? { action, id } : { action, id, locale, slug, revision, at }) });
      if (!response.ok) throw new Error((await response.json()).error);
      setEditing(false);
      setMessage(action === "schedule" ? "Publicación programada." : "Programación cancelada.");
      router.refresh();
    } catch (error) { setMessage(studioErrorMessage(error)); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || busy || !hasBody) return;
    const value = String(new FormData(event.currentTarget).get("at") ?? "");
    if (!value) return;
    void change("schedule", `${value}:00-05:00`);
  }

  return <div className="studio-schedule-controls">
    {!workerConfigured && <p className="studio-muted">Falta configurar el trabajador automático en este ambiente.</p>}
    {schedule && <p>
      {schedule.status === "pending" ? "Programada para" : "Programación por revisar"}{" "}
      <time dateTime={schedule.at}>{new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" }).format(new Date(schedule.at))}</time>
      {" · Bogotá"}
      {schedule.stale && <strong> · Guarda y reprograma la nueva revisión.</strong>}
      {schedule.error && <small> · {studioErrorMessage(new Error(schedule.error))}</small>}
    </p>}
    {editing ? <form className="studio-fields" onSubmit={submit}>
      <label>Fecha y hora de publicación en Bogotá<input type="datetime-local" name="at" required disabled={disabled || busy} /></label>
      <div className="studio-actions">
        <button className="button primary" disabled={disabled || busy || !hasBody}>Confirmar programación</button>
        <button className="button secondary" type="button" disabled={busy} onClick={() => setEditing(false)}>Volver</button>
      </div>
    </form> : <div className="studio-actions">
      <button className="button secondary" type="button" disabled={disabled || busy || !hasBody} onClick={() => setEditing(true)}>
        {schedule ? "Reprogramar" : "Programar publicación"}
      </button>
      {schedule && <button className="button secondary" type="button" disabled={busy} onClick={() => void change("cancel")}>Cancelar programación</button>}
    </div>}
    {message && <p role="status">{message}</p>}
  </div>;
}
