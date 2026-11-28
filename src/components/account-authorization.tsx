"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LEGAL_VERSION, legalPaths, type LegalLocale } from "@/modules/privacy/contracts";

export function AccountAuthorization({ locale, destination, authenticated }: { locale: LegalLocale; destination: string; authenticated: boolean }) {
  const router = useRouter();
  const es = locale === "es";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return <section className="journal-authorization" lang={locale}>
    <h1>{es ? "Antes de continuar" : "Before you continue"}</h1>
    <p>{es
      ? "Juan Carlos Villamoros González trata los datos de tu cuenta para identificarte, guardar tus preferencias, ofrecerte participación en la comunidad y proteger el Journal. Puedes ejercer tus derechos escribiendo a legal@villamoros.tech o llamando al +57 324 175 8173. Leer el blog es libre."
      : "Juan Carlos Villamoros González processes your account data to identify you, save your preferences, enable community participation and protect the Journal. Exercise your rights at legal@villamoros.tech or +57 324 175 8173. The blog is open to read."}</p>
    <p>{es ? "Los datos sensibles y de menores no se solicitan. Su entrega es facultativa." : "Sensitive information and children's data are not requested. Providing them is optional."}</p>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (pending) return;
      const values = new FormData(event.currentTarget);
      if (values.get("terms") !== "on" || values.get("authorize") !== "on") return;
      setPending(true);
      setError(false);
      try {
        const response = await fetch("/api/privacy", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ scope: "account", terms: true, authorize: true, surface: "account-form", locale, version: LEGAL_VERSION }),
        });
        if (!response.ok) throw new Error("privacy_unavailable");
        if (authenticated) window.location.assign(destination);
        else router.refresh();
      } catch {
        setError(true);
        setPending(false);
      }
    }}>
      <label><input type="checkbox" name="terms" required /><span>{es ? "Acepto los" : "I accept the"} <Link href={legalPaths[locale].terms} target="_blank">{es ? "términos y condiciones" : "terms and conditions"}</Link>.</span></label>
      <label><input type="checkbox" name="authorize" required /><span>{es ? "Autorizo el tratamiento descrito en la" : "I authorize the processing described in the"} <Link href={legalPaths[locale].privacy} target="_blank">{es ? "política de protección de datos" : "privacy policy"}</Link>.</span></label>
      <button type="submit" className="button primary" disabled={pending}>{pending ? (es ? "Guardando…" : "Saving…") : (es ? "Guardar y continuar" : "Save and continue")}</button>
      {error && <p role="alert">{es ? "No pudimos registrar tu autorización. Inténtalo de nuevo." : "We could not record your authorization. Please try again."}</p>}
    </form>
    <Link href={`/${locale}`}>{es ? "Seguir leyendo sin cuenta" : "Continue reading without an account"}</Link>
  </section>;
}
