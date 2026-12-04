"use client";

import { useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { readerArticleHref, readerRoutes, type ReaderEntry, type ReaderSection } from "@/modules/reader/state";
import { useReaderState } from "@/modules/reader/use-reader-state";
import { accountAuthorizationHref } from "@/modules/privacy/contracts";
import { accountLabels } from "./account-sidebar";
import { CommunityDiscussions } from "./community-discussions";
import { Bookmark, CheckSquare, Play } from "./icons";
import { useTheme } from "./theme-provider";

const labels = {
  es: {
    device: "Tus datos de lectura se guardan en tu cuenta.",
    loading: "Cargando tu espacio…", storageError: "No se pudieron cargar tus datos de lectura.",
    saveError: "No se pudieron guardar los cambios en tu cuenta.", signIn: "Iniciar sesión", retry: "Reintentar", authorize: "Renovar la autorización de tu cuenta",
    saved: "Guardados", ongoing: "En curso", finished: "Terminados", remove: "Quitar de guardados",
    read: "Leer", resume: "Continuar leyendo", explore: "Explorar artículos",
    emptyLibrary: "Aún no has guardado artículos.", emptyProgress: "Aún no tienes lecturas registradas.",
    account: "Cuenta", manageAccount: "Gestionar cuenta en Clerk", appearance: "Apariencia",
    light: "Claro", dark: "Oscuro", system: "Automático", reading: "Lectura",
    trackReading: "Guardar automáticamente mi progreso de lectura", readingTime: "Mostrar el tiempo estimado en los artículos",
  },
  en: {
    device: "Your reading data is saved to your account.",
    loading: "Loading your space…", storageError: "Could not load your reading data.",
    saveError: "Changes could not be saved to your account.", signIn: "Sign in", retry: "Try again", authorize: "Renew your account authorization",
    saved: "Saved", ongoing: "In progress", finished: "Completed", remove: "Remove from saved",
    read: "Read", resume: "Continue reading", explore: "Explore articles",
    emptyLibrary: "You have no saved articles yet.", emptyProgress: "You have no reading activity yet.",
    account: "Account", manageAccount: "Manage your Clerk account", appearance: "Appearance",
    light: "Light", dark: "Dark", system: "System", reading: "Reading",
    trackReading: "Automatically save my reading progress", readingTime: "Show estimated reading time on articles",
  },
} as const;

type Locale = keyof typeof labels;

function Preferences({ locale }: { locale: Locale }) {
  const copy = labels[locale];
  const { openUserProfile } = useClerk();
  const { preference, setPreference } = useTheme();
  const { state, update } = useReaderState();
  const [error, setError] = useState(false);

  return <div className="reader-preference-grid">
    <section className="preference-panel reader-settings">
      <h2>{copy.account}</h2>
      <button type="button" className="button secondary" onClick={() => openUserProfile()}>{copy.manageAccount}</button>
    </section>
    <section className="preference-panel reader-settings">
      <h2>{copy.appearance}</h2>
      <div className="reader-settings-options">
        {(["light", "dark", "system"] as const).map((theme) => <button type="button" className={`button ${theme === preference ? "primary" : "secondary"}`} key={theme} aria-pressed={theme === preference} onClick={() => setPreference(theme)}>{copy[theme]}</button>)}
      </div>
    </section>
    <section className="preference-panel reader-settings">
      <h2>{copy.reading}</h2>
      {(["trackReading", "showReadingTime"] as const).map((key) => <label key={key}>
        <input type="checkbox" checked={state.preferences[key]} onChange={async ({ currentTarget }) => {
          const checked = currentTarget.checked;
          setError(!await update({ action: "preference", key, value: checked }));
        }} />
        {key === "trackReading" ? copy.trackReading : copy.readingTime}
      </label>)}
      {error ? <p role="alert">{copy.saveError}</p> : null}
    </section>
  </div>;
}

export function ReaderDashboard({ locale, section }: { locale: Locale; section: ReaderSection }) {
  const copy = labels[locale];
  const { state, available, isLoaded, userId, update, retry, authorizationRequired } = useReaderState();
  const pathname = usePathname();
  const [writeError, setWriteError] = useState(false);
  const saved = state.entries.filter((entry) => entry.savedAt !== undefined).sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  const progress = state.entries.filter((entry) => entry.progress > 0).sort((a, b) => b.updatedAt - a.updatedAt);
  const metrics = [
    { label: copy.saved, value: saved.length, Icon: Bookmark },
    { label: copy.ongoing, value: progress.filter((entry) => entry.progress < 100).length, Icon: Play },
    { label: copy.finished, value: progress.filter((entry) => entry.progress === 100).length, Icon: CheckSquare },
  ];
  const library = section === "library";
  const list = library ? saved : progress;

  async function remove(entry: ReaderEntry) {
    setWriteError(!await update({ action: "article", article: entry, saved: false }));
  }

  return <div className="library-dashboard">
    <header className="library-heading">
      <div className="eyebrow"><span />{accountLabels[locale].space}</div>
      <h1>{accountLabels[locale][section]}</h1>
      {section !== "comments" ? <p>{copy.device}</p> : null}
    </header>
    {authorizationRequired ? <Link className="button secondary" href={accountAuthorizationHref(pathname)}>{copy.authorize}</Link> : section === "comments" && userId ? (
      <CommunityDiscussions locale={locale} source={{ view: "mine" }} />
    ) : !isLoaded ? <p role="status">{copy.loading}</p> : !userId ? <Link href="/sign-in">{copy.signIn}</Link> : !available ? <div className="archive-empty">
      <p role="alert">{copy.storageError}</p><button type="button" className="button secondary" onClick={retry}>{copy.retry}</button>
    </div> : section === "preferences" ? (
      <Preferences locale={locale} key={userId} />
    ) : <>
      <section className="library-stats reader-stats" aria-label={accountLabels[locale][section]}>
        {metrics.map(({ label, value, Icon }) => <div key={label}><Icon /><strong>{value}</strong><span>{label}</span></div>)}
      </section>
      <div className="library-section-title">
        <h2><span />{library ? copy.saved : accountLabels[locale].progress}</h2>
        {library ? <Link href={readerRoutes[locale].progress}>{accountLabels[locale].progress}</Link> : null}
      </div>
      {writeError ? <p role="alert">{copy.saveError}</p> : null}
      {list.length ? <ul className="reader-list">
        {list.map((entry) => <li key={entry.id}>
          <div>
            <h3><Link href={readerArticleHref(entry)} lang={entry.locale}>{entry.title}</Link></h3>
            {entry.progress > 0 ? <div className="reader-progress-value">
              <progress aria-label={copy.ongoing} max={100} value={entry.progress} /><span>{entry.progress}%</span>
            </div> : null}
          </div>
          <div className="reader-entry-actions">
            {entry.progress > 0 && entry.progress < 100
              ? <Link className="button secondary" href={readerArticleHref(entry, true)}>{copy.resume}</Link>
              : <Link className="button secondary" href={readerArticleHref(entry)}>{copy.read}</Link>}
            {library ? <button className="button secondary" type="button" onClick={() => remove(entry)} aria-label={`${copy.remove} · ${entry.title}`}>{copy.remove}</button> : null}
          </div>
        </li>)}
      </ul> : <div className="archive-empty"><p>{library ? copy.emptyLibrary : copy.emptyProgress}</p><Link className="button primary" href={`/${locale}/articulos`}>{copy.explore}</Link></div>}
    </>}
  </div>;
}
