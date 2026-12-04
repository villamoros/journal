"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Bell } from "./icons";

type Inbox = { unread: number; items: { id: string; kind: "reply" | "series"; title: string; href: string; createdAt: string; readAt: string | null }[] };

export function ReaderNotifications({ locale }: { locale: "es" | "en" }) {
  const es = locale === "es";
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox>();
  const [unread, setUnread] = useState(0);
  const [failed, setFailed] = useState(false);
  const [refresh, reload] = useState(0);
  const region = useId();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/notifications${open ? "?view=inbox" : ""}`, { signal: controller.signal });
        if (!response.ok) throw new Error("notifications");
        const data: Inbox = await response.json();
        if (controller.signal.aborted) return;
        setUnread(data.unread);
        if (open) { setInbox(data); setFailed(false); }
      } catch {
        if (!controller.signal.aborted && open) setFailed(true);
      }
    };
    const start = window.setTimeout(load, open ? 0 : 1800);
    const poll = window.setInterval(load, 60_000);
    return () => { controller.abort(); clearTimeout(start); clearInterval(poll); };
  }, [open, refresh]);

  async function mark(id?: string) {
    try {
      const response = await fetch("/api/notifications", {
        method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "read", id }),
      });
      if (!response.ok) throw new Error("notifications");
      reload((value) => value + 1);
    } catch { setFailed(true); }
  }

  return <div className="header-notifications" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    setOpen(false);
    button.current?.focus();
  }}>
    <button ref={button} type="button" className="icon-button notification-toggle"
      aria-label={es ? `Notificaciones (${unread} sin leer)` : `Notifications (${unread} unread)`}
      aria-expanded={open} aria-controls={region} onClick={() => setOpen((value) => !value)}>
      <Bell />{unread > 0 && <b aria-hidden="true">{unread > 99 ? "99+" : unread}</b>}
    </button>
    <section className="profile-menu notification-panel" id={region} hidden={!open} aria-label={es ? "Notificaciones" : "Notifications"}>
      <header><strong>{es ? "Notificaciones" : "Notifications"}</strong>
        {inbox && unread > 0 && <button type="button" onClick={() => void mark()}>{es ? "Marcar todas como leídas" : "Mark all as read"}</button>}
      </header>
      {failed ? <p role="status">{es ? "No se pudieron consultar o actualizar las notificaciones." : "Notifications could not be loaded or updated."} <button type="button" onClick={() => reload((value) => value + 1)}>{es ? "Reintentar" : "Try again"}</button></p>
        : !inbox ? <p role="status">{es ? "Cargando…" : "Loading…"}</p> : !inbox.items.length ? <p>{es ? "Aún no tienes notificaciones." : "You have no notifications yet."}</p>
        : <ul>{inbox.items.map((item) => <li key={item.id}>
          <Link href={item.href} prefetch={false} data-unread={!item.readAt} onClick={() => { if (!item.readAt) void mark(item.id); setOpen(false); }}>
            <span>{item.kind === "series" ? es ? "Nuevo artículo en una serie que sigues" : "New article in a series you follow"
              : es ? "Recibiste una respuesta" : "You received a reply"}{item.title && <strong>{item.title}</strong>}</span>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString(locale, { dateStyle: "medium" })}</time>
          </Link>
        </li>)}</ul>}
    </section>
  </div>;
}
