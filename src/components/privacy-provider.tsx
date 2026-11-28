"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { legalPaths, LEGAL_VERSION, type CookieDecision } from "@/modules/privacy/contracts";

const FunctionalStorage = createContext<boolean | undefined>(undefined);
export const useFunctionalStorage = () => useContext(FunctionalStorage);

const copy = {
  es: { title: "Tus preferencias de cookies", text: "Usamos almacenamiento esencial para la sesión, la seguridad y tu elección. Con tu permiso, recordamos el tema en este navegador. El Journal no activa analítica ni publicidad opcional.", policy: "Política de cookies", accept: "Aceptar funcionales", reject: "Sólo esenciales", adjust: "Preferencias de cookies", cancel: "Cerrar", error: "No pudimos registrar tu elección. Puedes seguir navegando con el almacenamiento opcional desactivado.", pending: "Guardando…" },
  en: { title: "Your cookie preferences", text: "Essential storage supports sessions, security and your choice. With your permission, we remember your theme in this browser. The Journal does not enable optional analytics or advertising.", policy: "Cookie policy", accept: "Accept functional", reject: "Essential only", adjust: "Cookie preferences", cancel: "Close", error: "We could not record your choice. You can keep browsing with optional storage disabled.", pending: "Saving…" },
};

export function PrivacyProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const locale = path === "/en" || path.startsWith("/en/") ? "en" : "es";
  const labels = copy[locale];
  const studio = path === "/admin" || path.startsWith("/admin/");
  const [decision, setDecision] = useState<CookieDecision | null | undefined>(undefined);
  const [settings, setSettings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const posting = useRef(false);

  useEffect(() => {
    if (studio) return;
    const controller = new AbortController();
    fetch("/api/privacy", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("privacy_unavailable");
        const result = await response.json();
        if (!controller.signal.aborted && !posting.current) setDecision(result.decision === "functional" || result.decision === "essential" ? result.decision : null);
      })
      .catch(() => {
        if (!controller.signal.aborted && !posting.current) {
          setFailed(true);
          setDecision(null);
        }
      });
    return () => controller.abort();
  }, [studio]);

  function closeSettings() {
    setSettings(false);
    trigger.current?.focus();
  }

  async function choose(next: CookieDecision) {
    if (posting.current) return;
    posting.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch("/api/privacy", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope: "cookies", decision: next, surface: settings ? "preferences" : "banner", locale, version: LEGAL_VERSION }),
      });
      if (!response.ok) throw new Error("privacy_unavailable");
      setDecision(next);
      if (settings) closeSettings();
    } catch {
      setFailed(true);
    } finally {
      posting.current = false;
      setSaving(false);
    }
  }

  const visible = !studio && (settings || decision === null);
  return <FunctionalStorage.Provider value={decision === undefined ? undefined : decision === "functional"}>
    {children}
    {!studio && <footer className="journal-footer" lang={locale}>
      <div className="page-shell journal-footer-inner">
        <div className="journal-footer-brand">
          <Link href={`/${locale}`} className="brand-mark" aria-label="Villamoros Journal"><i>JV</i></Link>
          <div><strong>Villamoros Journal</strong><p>{locale === "es" ? "Blog del portafolio de" : "Portfolio blog by"} Juan Carlos Villamoros González.</p>
            <a href="https://villamoros.tech">villamoros.tech ↗</a></div>
        </div>
        <nav aria-label={locale === "es" ? "Información legal" : "Legal information"}>
          <Link href={legalPaths[locale].terms}>{locale === "es" ? "Términos y condiciones" : "Terms and conditions"}</Link>
          <Link href={legalPaths[locale].privacy}>{locale === "es" ? "Protección de datos" : "Privacy policy"}</Link>
          <Link href={legalPaths[locale].cookies}>{labels.policy}</Link>
          <button ref={trigger} type="button" aria-expanded={visible} aria-controls={visible ? "journal-cookie-panel" : undefined}
            onClick={() => { setSettings(true); requestAnimationFrame(() => panel.current?.focus()); }}>{labels.adjust}</button>
        </nav>
        <div className="journal-footer-bottom"><span>© {new Date().getFullYear()} Villamoros Journal</span><a href="mailto:legal@villamoros.tech">legal@villamoros.tech</a></div>
      </div>
    </footer>}
    {visible && <section ref={panel} className="journal-cookie-panel" id="journal-cookie-panel" tabIndex={-1} aria-labelledby="journal-cookie-title" lang={locale}
      onKeyDown={(event) => { if (event.key === "Escape" && settings && decision) closeSettings(); }}>
      <div><h2 id="journal-cookie-title">{labels.title}</h2><p>{labels.text} <Link href={legalPaths[locale].cookies}>{labels.policy}</Link></p>
        {failed && <p role="alert">{labels.error}</p>}
      </div>
      <div className="journal-cookie-actions">
        <button type="button" className="button secondary" disabled={saving} onClick={() => void choose("essential")}>{labels.reject}</button>
        <button type="button" className="button secondary" disabled={saving} onClick={() => void choose("functional")}>{labels.accept}</button>
        {settings && decision && <button type="button" className="journal-cookie-close" onClick={closeSettings}>{labels.cancel}</button>}
        {saving && <small role="status">{labels.pending}</small>}
      </div>
    </section>}
  </FunctionalStorage.Provider>;
}
