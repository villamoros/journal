import Link from "next/link";

import { Book, Calendar, Chart, Comment, Edit, Envelope, Layers, Settings, Users } from "./icons";
import { StudioSearch } from "./studio-search";
import "./studio.css";

const destinations = [
  ["/admin", "Visión general", Layers],
  ["/admin/editorial", "Editorial", Edit],
  ["/admin/biblioteca", "Biblioteca editorial", Book],
  ["/admin/comunidad", "Comunidad", Comment],
  ["/admin/lectores", "Lectores", Users],
  ["/admin/newsletter", "Newsletter", Envelope],
  ["/admin/analitica", "Analítica", Chart],
  ["/admin/configuracion", "Configuración", Settings],
] as const;

export function StudioShell({ title, description, active, action, children }: {
  title: string; description: string; active: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  return <div className="studio-layout" lang="es">
    <aside className="studio-sidebar">
      <Link href="/admin" className="studio-brand"><span aria-hidden="true">JV</span><div><strong>Villamoros Journal</strong><small>Journal Studio</small></div></Link>
      <nav aria-label="Journal Studio">
        {destinations.map(([href, label, Icon]) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}><Icon />{label}</Link>)}
      </nav>
      <nav className="studio-quick" aria-label="Acceso rápido">
        <Link href="/admin/editorial/nuevo"><Edit />Nuevo artículo</Link>
        <Link href="/admin/calendario" aria-current={active === "/admin/calendario" ? "page" : undefined}><Calendar />Calendario editorial</Link>
        <Link href="/es">Ver sitio público ↗</Link>
      </nav>
    </aside>
    <main className="studio-main">
      <header className="studio-heading">
        <div><small className="studio-breadcrumb">Studio / {destinations.find(([href]) => href === active)?.[1] ?? "Calendario"}</small><h1>{title}</h1><p>{description}</p></div>
        <div className="studio-heading-tools"><StudioSearch />{action}</div>
      </header>
      {children}
    </main>
  </div>;
}
