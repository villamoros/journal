export function editorialLink(value: unknown): string | undefined {
  if (typeof value !== "string" || /\s|\\/.test(value)) return;
  if (/^\/(?!\/)[\w%/-]*(?:[?#].*)?$/.test(value) || /^#[\w-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}
