"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { readerRoutes, type ReaderSection } from "@/modules/reader/state";
import { Book, Chart, Comment, LogOut, Settings } from "./icons";

export const accountLabels = {
  es: { space: "Mi espacio", library: "Mi biblioteca", progress: "Progreso de lectura", comments: "Mis comentarios", preferences: "Preferencias", reader: "Lector", signOut: "Cerrar sesión" },
  en: { space: "My space", library: "My library", progress: "Reading progress", comments: "My comments", preferences: "Preferences", reader: "Reader", signOut: "Sign out" },
} as const;

const sections = { library: Book, progress: Chart, comments: Comment, preferences: Settings } satisfies Record<ReaderSection, typeof Book>;

export function AccountSidebar({ locale, studio = false }: { locale: "es" | "en"; studio?: boolean }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const path = usePathname();
  const copy = accountLabels[locale];
  const name = user?.fullName || user?.username || copy.reader;

  return <aside className="account-sidebar">
    <div className="account-profile">
      {user?.hasImage ? <Image className="account-avatar" src={user.imageUrl} width={72} height={72} alt="" unoptimized /> : <span className="account-avatar" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>}
      <h2>{name}</h2>
      {user?.username ? <p>@{user.username}</p> : null}
    </div>
    <nav aria-label={copy.space}>
      {(Object.keys(sections) as ReaderSection[]).map((section) => {
        const Icon = sections[section];
        const href = readerRoutes[locale][section];
        const active = path === href;
        return <Link key={href} href={href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}><Icon />{copy[section]}</Link>;
      })}
      {studio && <Link href="/admin"><Settings />Journal Studio</Link>}
    </nav>
    <button className="account-logout" type="button" onClick={() => void signOut({ redirectUrl: `/${locale}` })}><LogOut />{copy.signOut}</button>
  </aside>;
}
