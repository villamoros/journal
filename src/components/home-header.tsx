"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Book, Chart, ChevronDown, Comment, LogOut, Menu, Search, Settings, Sun } from "./icons";
import { useTheme } from "./theme-provider";

const labels = {
  es: { home: "Inicio", articles: "Artículos", disciplines: "Disciplinas", series: "Series", community: "Comunidad", search: "Buscar", theme: "Cambiar tema", profile: "Abrir menú de usuario", library: "Mi biblioteca", progress: "Progreso de lectura", comments: "Mis comentarios", preferences: "Preferencias", signOut: "Cerrar sesión", signIn: "Iniciar sesión", nav: "Navegación principal" },
  en: { home: "Home", articles: "Articles", disciplines: "Disciplines", series: "Series", community: "Community", search: "Search", theme: "Change theme", profile: "Open user menu", library: "My library", progress: "Reading progress", comments: "My comments", preferences: "Preferences", signOut: "Sign out", signIn: "Sign in", nav: "Main navigation" },
} as const;

function switchLocale(pathname: string, locale: "es" | "en") {
  if (locale === "es") {
    if (pathname === "/" || pathname === "/es") return "/en";
    return pathname.startsWith("/es/") ? `/en/${pathname.slice(4)}` : "/en";
  }
  if (pathname === "/en") return "/es";
  return pathname.startsWith("/en/") ? `/es/${pathname.slice(4)}` : "/es";
}

export function HomeHeader() {
  const pathname = usePathname();
  const locale: "es" | "en" = pathname === "/en" || pathname.startsWith("/en/") ? "en" : "es";
  const copy = labels[locale];
  const prefix = `/${locale}`;
  const navigation = [["01", copy.home, prefix], ["02", copy.articles, `${prefix}/articulos`], ["03", copy.disciplines, `${prefix}/disciplinas`], ["04", copy.series, `${prefix}/series`], ["05", copy.community, `${prefix}/comunidad`]] as const;
  const accountPrefix = locale === "es" ? "/es/mi-espacio" : "/en/my-space";
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const { toggleTheme, resolvedTheme } = useTheme();
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const initials = user?.firstName?.slice(0, 1) && user?.lastName?.slice(0, 1) ? `${user.firstName[0]}${user.lastName[0]}` : "JV";

  useEffect(() => {
    document.documentElement.lang = locale;
    function closeProfile(event: MouseEvent) { if (!profileRef.current?.contains(event.target as Node)) setProfileOpen(false); }
    document.addEventListener("mousedown", closeProfile);
    return () => document.removeEventListener("mousedown", closeProfile);
  }, [locale]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href={prefix} className="brand" aria-label="Villamoros Journal, home"><span className="brand-mark"><i>JV</i><b /></span><span className="brand-copy"><strong>Villamoros Journal</strong><small>Engineering · Systems · Technology</small></span></Link>
        <nav className="desktop-nav" aria-label={copy.nav}>{navigation.map(([number, label, href]) => <Link className={pathname === href || (href !== prefix && pathname.startsWith(href)) ? "active" : ""} href={href} key={href}><span>{number}</span>{label}</Link>)}</nav>
        <div className="header-actions">
          <button className="icon-button" type="button" aria-label={copy.search}><Search /></button>
          <Link className="language-button" href={switchLocale(pathname, locale)} hrefLang={locale === "es" ? "en" : "es"}>{locale.toUpperCase()} <ChevronDown /></Link>
          <button className="icon-button theme-button" type="button" aria-label={`${copy.theme}: ${resolvedTheme}`} aria-pressed={resolvedTheme === "dark"} onClick={toggleTheme}><Sun /></button>
          <div className="profile-control" ref={profileRef}>
            <button className="avatar-button" type="button" aria-label={copy.profile} aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}><span>{isLoaded && isSignedIn ? initials : "JV"}</span><b /></button>
            {profileOpen ? <div className="profile-menu">{isLoaded && isSignedIn ? <><div className="profile-summary"><span className="avatar-large">{initials}</span><div><strong>{user.fullName ?? "Juan Villamoros"}</strong><small>{user.username ? `@${user.username}` : user.primaryEmailAddress?.emailAddress}</small></div></div><Link href={`${accountPrefix}/${locale === "es" ? "biblioteca" : "library"}`}><Book />{copy.library}</Link><Link href={`${accountPrefix}/${locale === "es" ? "progreso" : "progress"}`}><Chart />{copy.progress}</Link><Link href={`${accountPrefix}/${locale === "es" ? "comentarios" : "comments"}`}><Comment />{copy.comments}</Link><Link href={`${accountPrefix}/${locale === "es" ? "preferencias" : "preferences"}`}><Settings />{copy.preferences}</Link><button type="button" onClick={() => signOut({ redirectUrl: prefix })}><LogOut />{copy.signOut}</button></> : <Link href="/sign-in" className="profile-sign-in"><span className="avatar-large">JV</span>{copy.signIn}</Link>}</div> : null}
          </div>
          <button className="icon-button mobile-menu-button" type="button" aria-label={copy.nav} aria-expanded={mobileOpen} onClick={() => setMobileOpen((value) => !value)}><Menu /></button>
        </div>
      </div>
      {mobileOpen ? <nav className="mobile-nav" aria-label={copy.nav}>{navigation.map(([number, label, href]) => <Link className={pathname === href || (href !== prefix && pathname.startsWith(href)) ? "active" : ""} href={href} key={href} onClick={() => setMobileOpen(false)}><span>{number}</span>{label}</Link>)}</nav> : null}
    </header>
  );
}
