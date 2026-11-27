"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { readerRoutes, type ReaderSection } from "@/modules/reader/state";
import { Book, Chart, ChevronDown, Comment, LogOut, Menu, Search, Settings, Sun } from "./icons";
import { useTheme } from "./theme-provider";

const labels = {
  es: { home: "Inicio", articles: "Artículos", disciplines: "Disciplinas", series: "Series", community: "Comunidad", search: "Buscar", theme: "Cambiar tema", profile: "Abrir menú de usuario", library: "Mi biblioteca", progress: "Progreso de lectura", comments: "Mis comentarios", preferences: "Preferencias", signOut: "Cerrar sesión", signIn: "Iniciar sesión", nav: "Navegación principal" },
  en: { home: "Home", articles: "Articles", disciplines: "Disciplines", series: "Series", community: "Community", search: "Search", theme: "Change theme", profile: "Open user menu", library: "My library", progress: "Reading progress", comments: "My comments", preferences: "Preferences", signOut: "Sign out", signIn: "Sign in", nav: "Main navigation" },
} as const;

function switchLocale(pathname: string, locale: "es" | "en") {
  const section = (Object.keys(readerRoutes[locale]) as ReaderSection[]).find((key) => readerRoutes[locale][key] === pathname);
  if (section) return readerRoutes[locale === "es" ? "en" : "es"][section];
  if (locale === "es") {
    if (pathname === "/" || pathname === "/es") return "/en";
    return pathname.startsWith("/es/") ? `/en/${pathname.slice(4)}` : "/en";
  }
  if (pathname === "/en") return "/es";
  return pathname.startsWith("/en/") ? `/es/${pathname.slice(4)}` : "/es";
}

export function HomeHeader({ articleAlternate }: { articleAlternate?: string | null }) {
  const pathname = usePathname();
  const locale: "es" | "en" = pathname === "/en" || pathname.startsWith("/en/") ? "en" : "es";
  const copy = labels[locale];
  const prefix = `/${locale}`;
  const navigation = [["01", copy.home, prefix], ["02", copy.articles, `${prefix}/articulos`], ["03", copy.disciplines, `${prefix}/disciplinas`], ["04", copy.series, `${prefix}/series`], ["05", copy.community, `${prefix}/comunidad`]] as const;
  const accountLinks = { library: Book, progress: Chart, comments: Comment, preferences: Settings };
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const { toggleTheme, resolvedTheme } = useTheme();
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const alternateLanguage = locale === "es" ? "en" : "es";
  const languageHref = articleAlternate === undefined ? switchLocale(pathname, locale) : articleAlternate;
  const initials = `${user?.firstName?.slice(0, 1) ?? ""}${user?.lastName?.slice(0, 1) ?? ""}`.toUpperCase() || user?.username?.slice(0, 1).toUpperCase() || "–";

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
          {languageHref ? <Link className="language-button" href={languageHref} hrefLang={alternateLanguage} aria-label={alternateLanguage === "en" ? "Read in English" : "Leer en español"}>{locale.toUpperCase()} <ChevronDown /></Link> : null}
          <button className="icon-button theme-button" type="button" aria-label={`${copy.theme}: ${resolvedTheme}`} aria-pressed={resolvedTheme === "dark"} onClick={toggleTheme}><Sun /></button>
          <div className="profile-control" ref={profileRef}>
            <button className="avatar-button" type="button" aria-label={copy.profile} aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}><span>{isLoaded && isSignedIn ? initials : "JV"}</span><b /></button>
            {profileOpen ? <div className="profile-menu">
              {isLoaded && isSignedIn ? <>
                <div className="profile-summary">
                  <span className="avatar-large" aria-hidden="true">{initials}</span>
                  <div><strong>{user.fullName || user.username || (locale === "es" ? "Mi cuenta" : "My account")}</strong>{user.username ? <small>@{user.username}</small> : null}</div>
                </div>
                {(Object.keys(accountLinks) as ReaderSection[]).map((key) => {
                  const Icon = accountLinks[key];
                  return <Link key={key} href={readerRoutes[locale][key]} onClick={() => setProfileOpen(false)}><Icon />{copy[key]}</Link>;
                })}
                <button type="button" onClick={() => void signOut({ redirectUrl: prefix })}><LogOut />{copy.signOut}</button>
              </> : <Link href={`/sign-in?redirect_url=${encodeURIComponent(readerRoutes[locale].library)}`} className="profile-sign-in">{copy.signIn}</Link>}
            </div> : null}
          </div>
          <button className="icon-button mobile-menu-button" type="button" aria-label={copy.nav} aria-expanded={mobileOpen} onClick={() => setMobileOpen((value) => !value)}><Menu /></button>
        </div>
      </div>
      {mobileOpen ? <nav className="mobile-nav" aria-label={copy.nav}>
        {navigation.map(([number, label, href]) => <Link className={pathname === href || (href !== prefix && pathname.startsWith(href)) ? "active" : ""} href={href} key={href} onClick={() => setMobileOpen(false)}><span>{number}</span>{label}</Link>)}
        {languageHref ? <Link href={languageHref} hrefLang={alternateLanguage} onClick={() => setMobileOpen(false)}>{alternateLanguage === "en" ? "English" : "Español"}</Link> : null}
        <button className="button secondary" type="button" aria-pressed={resolvedTheme === "dark"} onClick={toggleTheme}>{copy.theme}</button>
      </nav> : null}
    </header>
  );
}
