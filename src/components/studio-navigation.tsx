"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Book, Calendar, Chart, Comment, Edit, Envelope, Layers, Menu, Settings, Shield, Users } from "./icons";

const destinations = [
  ["/admin", "Visión general", Layers],
  ["/admin/editorial", "Editorial", Edit],
  ["/admin/biblioteca", "Biblioteca editorial", Book],
  ["/admin/calendario", "Calendario editorial", Calendar],
  ["/admin/comunidad", "Comunidad", Comment],
  ["/admin/lectores", "Lectores", Users],
  ["/admin/newsletter", "Newsletter", Envelope],
  ["/admin/analitica", "Analítica", Chart],
  ["/admin/configuracion", "Configuración", Settings],
  ["/admin/privacidad", "Registro de privacidad", Shield],
] as const;

export function StudioNavigation({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const section = destinations.find(([path]) => path === active)?.[1];

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !sidebar.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return <aside className="studio-sidebar" ref={sidebar} onKeyDown={(event) => {
    if (event.key === "Escape" && open && toggle.current?.getClientRects().length) {
      setOpen(false);
      toggle.current.focus();
    }
  }}>
    <div className="studio-sidebar-header">
      <Link href="/admin" className="studio-brand" onClick={() => setOpen(false)}>
        <span aria-hidden="true">JV</span><span><strong>Journal Studio</strong><small>Villamoros Journal</small></span>
      </Link>
      <button type="button" ref={toggle} className="studio-menu-toggle" aria-expanded={open} aria-controls="studio-menu"
        onClick={() => setOpen(!open)}><Menu aria-hidden="true" />{open ? "Cerrar" : "Menú"}</button>
    </div>
    <div className="studio-menu" id="studio-menu" data-open={open}>
      <nav aria-label="Secciones de Journal Studio">
        {destinations.map(([href, label, Icon]) =>
          <Link key={href} href={href} aria-current={active === href ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon aria-hidden="true" />{label}
          </Link>)}
      </nav>
      <nav className="studio-quick" aria-label="Acceso rápido">
        <Link href="/admin/editorial/nuevo" onClick={() => setOpen(false)}><Edit aria-hidden="true" />Nuevo artículo</Link>
        <Link href="/es" onClick={() => setOpen(false)}><ArrowUpRight aria-hidden="true" />Ver sitio público</Link>
      </nav>
    </div>
    {section && <span className="studio-mobile-section">{section}</span>}
  </aside>;
}
