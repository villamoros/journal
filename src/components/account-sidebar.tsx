"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Book, Chart, Comment, LogOut, Settings } from "./icons";

const accountNavigation = [
  ["Mi Biblioteca", "/es/mi-espacio/biblioteca", Book],
  ["Progreso de Lectura", "/es/mi-espacio/progreso", Chart],
  ["Mis Comentarios", "/es/mi-espacio/comentarios", Comment],
  ["Preferencias", "/es/mi-espacio/preferencias", Settings],
] as const;

type AccountSidebarProps = { quote?: string };

export function AccountSidebar({ quote = "Leer, discutir y construir conocimiento es también una forma de ingeniería." }: AccountSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="account-sidebar">
      <div className="account-profile">
        <span className="account-avatar">JV<b /></span>
        <h2>Juan Villamoros</h2>
        <p>@villamoros</p>
        <small>Lector · Autor</small>
      </div>
      <nav aria-label="Mi espacio">
        {accountNavigation.map(([label, href, Icon]) => <Link key={href} href={href} className={pathname === href ? "active" : ""}><Icon />{label}</Link>)}
      </nav>
      <div className="account-quote" aria-hidden="true">
        <svg viewBox="0 0 180 120"><path d="M88 102c4-17 1-31 6-47 4-11 11-20 15-34M92 60c-10-13-24-18-35-22M97 49c14-7 29-7 42-3M106 28c-8-8-15-11-23-14M87 101c-11 3-22 5-33 4" /><path d="M50 35c7-13 20-15 29-7 2-14 18-20 28-9 10-9 25-3 24 8 16-4 27 11 18 23 7 9-2 20-14 19-4 13-22 14-30 5-9 11-27 6-29-6-14 7-27-6-20-18-9-1-12-11-6-15Z" /></svg>
        <blockquote>{`“${quote}”`}</blockquote>
        <span />
      </div>
      <button className="account-logout" type="button"><LogOut />Cerrar sesión</button>
    </aside>
  );
}
