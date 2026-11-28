import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCommunityRepository } from "@/modules/community/repository";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
  repository: vi.fn(),
  editorial: vi.fn(),
  authorized: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth, currentUser: mocks.currentUser }));
vi.mock("@/modules/community/database", () => ({ communityRepository: mocks.repository }));
vi.mock("@/modules/privacy/session", () => ({ accountPrivacyAuthorized: mocks.authorized }));
vi.mock("@/modules/editorial/articles/article-service", () => ({ loadEditorialDetail: mocks.editorial }));

import { GET, POST } from "./route";

const origin = "https://journal.example.test";
const url = `${origin}/api/community`;

function signIn(userId: string | null) {
  mocks.auth.mockResolvedValue({ userId });
  mocks.currentUser.mockResolvedValue(userId ? { id: userId, username: userId } : null);
}

function post(body: object, requestOrigin = origin) {
  return POST(new Request(url, { method: "POST", headers: { origin: requestOrigin, "content-type": "application/json" }, body: JSON.stringify(body) }));
}

describe.skipIf(!hasTestPostgres)("community route", () => {
  let fixture: Awaited<ReturnType<typeof testPostgres>>;
  beforeEach(async () => {
    fixture = await testPostgres();
    mocks.repository.mockReturnValue(createCommunityRepository(fixture.db));
    mocks.authorized.mockResolvedValue(true);
    vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  });
  afterEach(async () => {
    await fixture?.close();
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("serves content across accounts and gates moderation and writes", async () => {
    const entry = { action: "publish", locale: "es", kind: "idea", title: "Una idea real", body: "Un texto compartido", tags: [] };
    signIn(null);
    expect((await post(entry)).status).toBe(401);
    signIn("author");
    expect((await post(entry, "https://other.example.test")).status).toBe(403);
    mocks.authorized.mockResolvedValueOnce(false);
    expect((await post(entry)).status).toBe(428);
    const created = await post(entry);
    expect(created.status).toBe(201);
    const { id } = await created.json();
    signIn("reader");
    expect((await GET(new Request(`${url}?view=moderation`))).status).toBe(403);
    expect((await post({ action: "report", id, reason: "Necesita revisión" })).status).toBe(201);
    expect((await post({ action: "moderate", id, decision: "hide", reason: "Revisión del reporte" })).status).toBe(403);
    signIn(null);
    const feed = await GET(new Request(`${url}?locale=es`));
    expect(feed.headers.get("cache-control")).toBe("private, no-store");
    expect(await feed.json()).toMatchObject({ entries: [{ id, canEdit: false }] });
    signIn("owner");
    expect((await post({ action: "moderate", id, decision: "hide", reason: "Revisión del reporte" })).status).toBe(200);
    const hidden = await GET(new Request(`${url}?view=thread&id=${id}`));
    expect(hidden.status).toBe(404);
  });

  it("accepts article comments only after the edition is verified", async () => {
    signIn("author");
    const command = { action: "comment", locale: "es", slug: "articulo", body: "Comentario de prueba" };
    mocks.editorial.mockResolvedValueOnce({ status: "missing" }).mockResolvedValue({ status: "ready", article: { editionId: "edition-es", title: "Artículo" } });
    expect((await post(command)).status).toBe(404);
    expect((await post(command)).status).toBe(201);
    const own = await GET(new Request(`${url}?view=mine`));
    expect(await own.json()).toMatchObject({ entries: [{ title: "Artículo", canEdit: true }] });
    signIn("other-reader");
    const others = await GET(new Request(`${url}?view=mine`));
    expect(await others.json()).toEqual({ entries: [], hasNext: false });
  });
});
