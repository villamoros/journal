import { setTimeout as delay } from "node:timers/promises";
import { writeFile } from "node:fs/promises";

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
  { label: "Frescura editorial", path: `/api/editorial/articles?locale=${article.split("/")[1]}&limit=1&sort=recent`,
    matches: async (response) => {
      const { items } = await response.json();
      const publishedAt = Date.parse(items?.[0]?.publishedAt ?? "");
      return Number.isFinite(publishedAt) ? { ageHours: Math.max(0, Math.round((Date.now() - publishedAt) / 3_600_000)) } : false;
    } },
];

async function probe({ path, matches }) {
  const start = performance.now();
  let requestId;
  const measure = (failure, detail) => ({ durationMs: Math.round(performance.now() - start), failure, requestId, ...detail });
  try {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(15_000), redirect: "error" });
    const candidate = response.headers.get("x-request-id");
    if (candidate && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(candidate)) requestId = candidate;
    if (!response.ok) {
      await response.body?.cancel();
      return measure(`HTTP ${response.status}`);
    }
    const outcome = await matches(response);
    return outcome ? measure(null, typeof outcome === "object" ? outcome : undefined) : measure("respuesta inesperada");
  } catch {
    return measure("error de conexión o respuesta ilegible");
  }
}

const checkedAt = new Date().toISOString();
const results = await Promise.all(checks.map(async (check) => {
  const attempts = [await probe(check)];
  if (attempts[0].failure) {
    await delay(2_000);
    attempts.push(await probe(check));
  }
  return { label: check.label, attempts };
}));

if (process.env.JOURNAL_MONITOR_REPORT) {
  await writeFile(process.env.JOURNAL_MONITOR_REPORT, JSON.stringify({ checkedAt, results }) + "\n");
}

for (const { label, attempts } of results) {
  const { failure, durationMs, ageHours, requestId } = attempts.at(-1);
  if (!failure) console.log(`${label} ✓ ${durationMs} ms${ageHours === undefined ? "" : ` · ${ageHours} h desde la última publicación`}`);
  else {
    const prefix = process.env.GITHUB_ACTIONS === "true" ? "::error title=Journal no disponible::" : "";
    console.error(`${prefix}${label} falló dos veces. ${failure}.${requestId ? ` Solicitud ${requestId}.` : ""} Ver docs/sprint-1-operaciones.md`);
    process.exitCode = 1;
  }
}
