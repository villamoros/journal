import "server-only";

export function journalSiteUrl(): URL | null {
  try {
    const url = new URL(process.env.JOURNAL_SITE_URL?.trim() || "https://journal.villamoros.tech");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

export function journalPathAlternates(locale: "es" | "en", path = "", paired = true) {
  const origin = journalSiteUrl();
  const absolute = (value: string) => origin ? new URL(value, origin).href : value;
  const es = absolute(`/es${path}`);
  const en = absolute(`/en${path}`);
  return {
    canonical: locale === "es" ? es : en,
    languages: paired ? { es, en, ...(path === "" && { "x-default": es }) } : undefined,
    types: { "application/rss+xml": absolute(`/${locale}/rss.xml`) },
  };
}
