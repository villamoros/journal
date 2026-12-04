"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { readerRoutes, type ReaderSection } from "@/modules/reader/state";
import { Book, Chart, ChevronDown, Comment, Layers, LogOut, Menu, Search, Settings, Sun } from "./icons";
import { useTheme } from "./theme-provider";
const ReaderNotifications = dynamic(() => import("./reader-notifications").then((module) => module.ReaderNotifications), { ssr: false });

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
  const [studioOwner, setStudioOwner] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const mobileNav = useRef<HTMLElement>(null);
  const { toggleTheme, resolvedTheme } = useTheme();
  const { user, isLoaded, isSignedIn } = useUser();
  const userId = user?.id;
  const { signOut } = useClerk();
  const alternateLanguage = locale === "es" ? "en" : "es";
  const languageHref = articleAlternate === undefined ? switchLocale(pathname, locale) : articleAlternate;
  const focusArchiveSearch = () => {
    if (pathname === `${prefix}/articulos`) document.getElementById("buscar")?.focus();
  };
  const initials = `${user?.firstName?.slice(0, 1) ?? ""}${user?.lastName?.slice(0, 1) ?? ""}`.toUpperCase() || user?.username?.slice(0, 1).toUpperCase() || "–";

  useEffect(() => {
    document.documentElement.lang = locale;
    function closeProfile(event: MouseEvent) { if (!profileRef.current?.contains(event.target as Node)) setProfileOpen(false); }
    document.addEventListener("mousedown", closeProfile);
    return () => document.removeEventListener("mousedown", closeProfile);
  }, [locale]);

  useEffect(() => {
    if (mobileOpen) mobileNav.current?.querySelector("a")?.focus();
  }, [mobileOpen]);

  useEffect(() => {
    if (!userId || !profileOpen) return;
    const request = new AbortController();
    async function loadAccess(id: string) {
      try {
        const result = await fetch("/api/account", { cache: "no-store", signal: request.signal });
        const access = result.ok ? await result.json() : null;
        if (!request.signal.aborted) setStudioOwner(access?.studio === true ? id : null);
      } catch {
        if (!request.signal.aborted) setStudioOwner(null);
      }
    }
    void loadAccess(userId);
    return () => request.abort();
  }, [profileOpen, userId]);

  return (
    <header className="site-header" onKeyDown={(event) => {
      if (event.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
        mobileButton.current?.focus();
      }
    }} onBlur={(event) => {
      if (mobileOpen && event.relatedTarget !== mobileButton.current && !mobileNav.current?.contains(event.relatedTarget)) setMobileOpen(false);
    }}>
      <div className="header-inner">
        <Link href={prefix} className="brand" aria-label={`Villamoros Journal, ${copy.home}`}><span className="brand-mark"><i>JV</i><b /></span><span className="brand-copy"><strong>Villamoros Journal</strong><small lang="en">Engineering · Systems · Technology</small></span></Link>
        <nav className="desktop-nav" aria-label={copy.nav}>{navigation.map(([number, label, href]) => <Link aria-current={pathname === href ? "page" : undefined} className={pathname === href || (href !== prefix && pathname.startsWith(href)) ? "active" : ""} href={href} key={href}><span aria-hidden="true">{number}</span>{label}</Link>)}</nav>
        <div className="header-actions">
          <Link className="icon-button" href={`${prefix}/articulos#buscar`} aria-label={copy.search} onClick={focusArchiveSearch}><Search /></Link>
          {languageHref ? <Link className="language-button" href={languageHref} hrefLang={alternateLanguage} aria-label={alternateLanguage === "en" ? "Read in English" : "Leer en español"}>{locale.toUpperCase()} <ChevronDown /></Link> : null}
          <button className="icon-button theme-button" type="button" aria-label={locale === "es" ? "Modo oscuro" : "Dark mode"} aria-pressed={resolvedTheme === "dark"} onClick={toggleTheme}><Sun /></button>
          {isLoaded && isSignedIn && <ReaderNotifications key={userId} locale={locale} />}
          <div className="profile-control" ref={profileRef} onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setProfileOpen(false);
          }} onKeyDown={(event) => {
            if (event.key === "Escape" && profileOpen) {
              event.stopPropagation();
              setProfileOpen(false);
              profileButtonRef.current?.focus();
            }
          }}>
            <button className="avatar-button" ref={profileButtonRef} type="button" aria-label={copy.profile} aria-expanded={profileOpen} aria-controls={profileOpen ? "header-account-links" : undefined} onClick={() => setProfileOpen((value) => !value)}><span>{isLoaded && isSignedIn ? initials : "JV"}</span><b /></button>
            {profileOpen ? <div className="profile-menu" id="header-account-links">
              {isLoaded && isSignedIn ? <>
                <div className="profile-summary">
                  <span className="avatar-large" aria-hidden="true">{initials}</span>
                  <div><strong>{user.fullName || user.username || (locale === "es" ? "Mi cuenta" : "My account")}</strong>{user.username ? <small>@{user.username}</small> : null}</div>
                </div>
                {studioOwner && studioOwner === userId && <Link className="profile-studio-link" href="/admin" prefetch={false} onClick={() => setProfileOpen(false)}>
                  <Layers aria-hidden="true" /><span><strong>Journal Studio</strong><small>{locale === "es" ? "Panel de administración" : "Admin dashboard"}</small></span>
                </Link>}
                {(Object.keys(accountLinks) as ReaderSection[]).map((key) => {
                  const Icon = accountLinks[key];
                  return <Link key={key} href={readerRoutes[locale][key]} onClick={() => setProfileOpen(false)}><Icon />{copy[key]}</Link>;
                })}
                <button type="button" onClick={() => void signOut({ redirectUrl: prefix })}><LogOut />{copy.signOut}</button>
              </> : <Link href={`/sign-in?redirect_url=${encodeURIComponent(readerRoutes[locale].library)}`} className="profile-sign-in">{copy.signIn}</Link>}
            </div> : null}
          </div>
          <button ref={mobileButton} className="icon-button mobile-menu-button" type="button" aria-label={copy.nav} aria-expanded={mobileOpen}
            aria-controls="journal-mobile-nav" onClick={() => { setProfileOpen(false); setMobileOpen((value) => !value); }}><Menu /></button>
        </div>
      </div>
      <nav ref={mobileNav} id="journal-mobile-nav" hidden={!mobileOpen} className="mobile-nav" aria-label={copy.nav}>
        {navigation.map(([number, label, href]) => <Link aria-current={pathname === href ? "page" : undefined} className={pathname === href || (href !== prefix && pathname.startsWith(href)) ? "active" : ""} href={href} key={href} onClick={() => setMobileOpen(false)}><span aria-hidden="true">{number}</span>{label}</Link>)}
        <Link href={`${prefix}/articulos#buscar`} onClick={() => { setMobileOpen(false); focusArchiveSearch(); }}>{copy.search}</Link>
        {languageHref ? <Link href={languageHref} hrefLang={alternateLanguage} onClick={() => setMobileOpen(false)}>{alternateLanguage === "en" ? "English" : "Español"}</Link> : null}
        <button className="button secondary" type="button" aria-pressed={resolvedTheme === "dark"} onClick={toggleTheme}>{locale === "es" ? "Modo oscuro" : "Dark mode"}</button>
      </nav>
    </header>
  );
}
