import { expect, it, vi } from "vitest";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { loadHistoricalArticleSlug, publishedTranslation, queryPublishedDetail } from "./article-service";
import { readPublishedPath, rememberPublishedPaths } from "./published-paths";
import { createCommunityRepository } from "@/modules/community/repository";
import { createReaderRepository } from "@/modules/reader/postgres";
import { readerArticleHref } from "@/modules/reader/state";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(), postgres: vi.fn(), tasks: [] as (() => Promise<void>)[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => mocks.tasks.push(task) }));
vi.mock("@/shared/graphql/hygraph", () => ({ executeHygraphQuery: mocks.execute }));
vi.mock("@/shared/db/postgres", async (original) => ({
  ...await original<typeof import("@/shared/db/postgres")>(), postgres: mocks.postgres,
}));

it.skipIf(!hasTestPostgres)("resolves a previously published slug to the same edition and rechecks its translation and stage", async () => {
  const { db, close } = await testPostgres();
  try {
    vi.stubEnv("DATABASE_URL", "isolated-test-database");
    mocks.postgres.mockReturnValue(db);
    const es = { editionId: "stable-es", slug: "antes", title: "Arquitectura", language: "es", updatedAt: "2026-12-02T14:00:00Z" };
    const en = { ...es, editionId: "stable-en", slug: "architecture", language: "en" };
    let visible = true;
    mocks.execute.mockImplementation(async (query, variables) => {
      if (query.includes("query EditorialSchema")) return {
        edition: { fields: [{ name: "group" }] }, language: { enumValues: [{ name: "es" }, { name: "en" }] },
        locale: { enumValues: [{ name: "es_CO" }, { name: "en" }] }, group: { fields: [{ name: "editions" }] }, section: null, code: null,
      };
      if (query.includes("query EditorialArticleDetail")) {
        const found = [es, en].find(({ language, slug }) => `${language}/${slug}` === variables.routeKey);
        const counterpart = found === es ? en : es;
        return { articleEdition: found && visible ? { ...found, group: { editions: [counterpart] } } : null };
      }
      expect(variables.where).toEqual({ language: "es", editionId: es.editionId });
      return { articleEditions: visible ? [es] : [], articleEditionsConnection: { aggregate: { count: visible ? 1 : 0 } } };
    });

    const previous = await queryPublishedDetail("es", "antes");
    expect(previous?.editionId).toBe(es.editionId);
    const reader = createReaderRepository(db);
    const community = createCommunityRepository(db);
    const actor = { id: "reader-test", name: "Reader", owner: false };
    await reader.update(actor.id, { action: "article", saved: true, article: { id: es.editionId, locale: "es", slug: es.slug, title: es.title } });
    await community.mutate(actor, { action: "comment", locale: "es", slug: es.slug, body: "Comentario de ensayo." },
      { id: es.editionId, title: es.title });
    for (const task of mocks.tasks.splice(0)) await task();
    await rememberPublishedPaths("es", [{ slug: "antes", editionId: "another-edition" }]);
    expect(await readPublishedPath("es", "antes")).toBe(es.editionId);

    es.slug = "despues";
    await expect(loadHistoricalArticleSlug("es", "antes")).resolves.toBe("despues");
    await expect(publishedTranslation("es", "despues")).resolves.toBe("architecture");
    await expect(publishedTranslation("en", "architecture")).resolves.toBe("despues");
    expect((await queryPublishedDetail("es", "despues"))?.editionId).toBe(previous?.editionId);
    const bookmark = (await reader.read(actor.id)).state.entries[0];
    expect(readerArticleHref(bookmark)).toBe("/es/articulos/antes");
    expect(bookmark.id).toBe(es.editionId);
    const thread = await community.list({ view: "article", locale: "es", slug: "despues", page: 1 }, null, es.editionId);
    expect(thread.entries).toMatchObject([{ articleSlug: "antes", body: "Comentario de ensayo." }]);

    visible = false;
    await expect(loadHistoricalArticleSlug("es", "antes")).resolves.toBeUndefined();
  } finally {
    for (const task of mocks.tasks.splice(0)) await task();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
    await close();
  }
}, 15_000);
