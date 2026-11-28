import "server-only";

export function journalSiteUrl(): URL | null {
  try {
    const fallback = process.env.VERCEL_ENV === "production" ? "https://journal.villamoros.tech" : "";
    const url = new URL(process.env.JOURNAL_SITE_URL || fallback);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

export function journalHomeAlternates(locale: "es" | "en") {
  const origin = journalSiteUrl();
  const es = origin ? new URL("/es", origin).href : "/es";
  const en = origin ? new URL("/en", origin).href : "/en";
  return { canonical: locale === "es" ? es : en, languages: { es, en, "x-default": es } };
}
