import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";
import { GET as rss } from "../[locale]/rss.xml/route";

const archive = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/modules/editorial/articles/article-service", () => ({ loadEditorialArchive: archive, loadEditorialFeed: archive }));
vi.mock("@/modules/editorial/articles/editorial-catalog", async (original) => ({
  ...await original<typeof import("@/modules/editorial/articles/editorial-catalog")>(),
  loadCatalogSection: async (locale: string) => ({
    status: "available", entries: locale === "es" ? [{ slug: "arquitectura" }] : [],
  }),
}));
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

const published = { slug: "articulo", editionId: "stable", title: "Diseño & sistemas", publishedAt: "2026-11-30T14:00:00Z",
  updatedAt: "2026-12-02T14:00:00Z", excerpt: "Texto <técnico>" };
const excluded = { ...published, slug: "oculto", editionId: "hidden", noIndex: true };

it("serializes a complete inventory and locale RSS without noindex editions", async () => {
  vi.stubEnv("JOURNAL_SITE_URL", "https://journal.example.test");
  archive.mockResolvedValue({ status: "ready", data: { items: [published, excluded], pagination: { total: 2, totalPages: 1 } } });
  const response = await GET();
  expect(response.status).toBe(200);
  const sitemap = await response.text();
  expect(sitemap).toContain("/es/articulos/articulo</loc>");
  expect(sitemap).toContain("/en/articulos/articulo</loc>");
  expect(sitemap).toContain("/es/series/arquitectura</loc>");
  expect(sitemap).not.toContain("/en/series/arquitectura");
  expect(sitemap).not.toMatch(/oculto|\/admin/);

  const feed = await rss(new Request("https://journal.example.test/en/rss.xml"), { params: Promise.resolve({ locale: "en" }) });
  const markup = await feed.text();
  expect(feed.headers.get("content-type")).toContain("application/rss+xml");
  expect(markup).toContain('<atom:link href="https://journal.example.test/en/rss.xml" rel="self"');
  expect(markup).toContain("Diseño &amp; sistemas");
  expect(markup).toContain("Texto &lt;técnico&gt;");
  expect(markup).not.toContain("oculto");
});

it("serves a retryable 503 when a later sitemap page fails", async () => {
  vi.stubEnv("JOURNAL_SITE_URL", "https://journal.example.test");
  archive.mockImplementation(({ locale, page }) => {
    if (locale === "en") return { status: "ready", data: { items: [], pagination: { total: 0, totalPages: 0 } } };
    if (page === 2) return { status: "unavailable" };
    return { status: "ready", data: { items: Array.from({ length: 24 }, (_, index) => ({ ...published,
      slug: `articulo-${index}`, editionId: String(index) })), pagination: { total: 25, totalPages: 2 } } };
  });
  const response = await GET();
  expect(response.status).toBe(503);
  expect(response.headers.get("retry-after")).toBe("60");
  expect(await response.text()).toBe("");
});
