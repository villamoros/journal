import { setTimeout as delay } from "node:timers/promises";

const origin = new URL(process.env.JOURNAL_MONITOR_ORIGIN ?? "");
const article = process.env.JOURNAL_MONITOR_ARTICLE_PATH ?? "";
const localHttp = origin.protocol === "http:" && origin.hostname === "127.0.0.1";
if ((!localHttp && origin.protocol !== "https:") || origin.username || origin.password ||
    !/^\/(es|en)\/articulos\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article)) {
  throw new Error("Set JOURNAL_MONITOR_ORIGIN and JOURNAL_MONITOR_ARTICLE_PATH to an origin and a published article path.");
}

const checks = [
  { label: "Portada", path: "/es", matches: async (response) => /<h1\b/i.test(await response.text()) },
  { label: "Artículo", path: article, matches: async (response) => /<article\b/i.test(await response.text()) },
  { label: "Sitemap", path: "/sitemap.xml", matches: async (response) => {
    const xml = await response.text();
    return /<urlset\b/i.test(xml) && /<loc>\s*https?:\/\/[^<]+<\/loc>/i.test(xml);
  } },
  { label: "Readiness", path: "/api/health", matches: async (response) => (await response.json()).ready === true },
];

async function probe({ path, matches }) {
  try {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(15_000), redirect: "error" });
    if (!response.ok) {
      await response.body?.cancel();
      return `HTTP ${response.status}`;
    }
    return await matches(response) ? null : "respuesta inesperada";
  } catch {
    return "error de conexión o respuesta ilegible";
  }
}

const results = await Promise.all(checks.map(async (check) => {
  let failure = await probe(check);
  if (failure) {
    await delay(2_000);
    failure = await probe(check);
  }
  return { ...check, failure };
}));

for (const { label, failure } of results) {
  if (!failure) console.log(`${label} ✓`);
  else {
    const prefix = process.env.GITHUB_ACTIONS === "true" ? "::error title=Journal no disponible::" : "";
    console.error(`${prefix}${label} falló dos veces. ${failure}. Ver docs/sprint-1-operaciones.md`);
    process.exitCode = 1;
  }
}
