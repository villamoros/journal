import "server-only";

export function journalSiteUrl(): URL | null {
  try {
    const url = new URL(process.env.JOURNAL_SITE_URL ?? "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}
