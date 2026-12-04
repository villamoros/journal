import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { applyClerkProfileEvent } from "@/modules/identity/webhooks/profile-repository";
import { DEFAULT_READER_STATE } from "@/modules/reader/state";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), database: vi.fn(), authorized: vi.fn().mockResolvedValue(true), functional: vi.fn().mockResolvedValue(true) }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/modules/privacy/session", () => ({ accountPrivacyAuthorized: mocks.authorized, functionalStorageAuthorized: mocks.functional }));
vi.mock("@/shared/db/postgres", async (original) => ({
  ...await original<typeof import("@/shared/db/postgres")>(), postgres: mocks.database,
}));

import { GET, POST } from "./route";

let fixture: Awaited<ReturnType<typeof testPostgres>>;
beforeAll(async () => {
  if (!hasTestPostgres) return;
  fixture = await testPostgres();
  mocks.database.mockReturnValue(fixture.db);
});
afterAll(async () => { await fixture?.close(); });

const origin = "https://journal.example.test";
const article = { id: "edition", locale: "es", slug: "datos", title: "Datos editoriales" };
const get = (userId: string) => GET(new Request(`${origin}/api/reader`, { headers: { "x-journal-reader": userId } }));
function post(userId: string, command: unknown, source = origin) {
  return POST(new Request(`${origin}/api/reader`, {
    method: "POST", headers: { origin: source, "x-journal-reader": userId, "content-type": "application/json" },
    body: JSON.stringify(command),
  }));
}

it("requires authorization before reading account state", async () => {
  mocks.auth.mockResolvedValue({ userId: "reader-a" });
  mocks.authorized.mockResolvedValueOnce(false);
  const response = await get("reader-a");
  expect(response.status).toBe(428);
  expect(await response.json()).toMatchObject({ error: "privacy_authorization_required" });
});

it.skipIf(!hasTestPostgres)("isolates accounts, merges concurrent reading commands and imports local history only once", async () => {
  mocks.auth.mockResolvedValue({ userId: "reader-a" });
  expect((await get("reader-b")).status).toBe(403);
  expect((await post("reader-a", {}, "https://elsewhere.example.test")).status).toBe(403);
  const importCommand = { action: "import", state: { ...DEFAULT_READER_STATE, entries: [{ ...article, progress: 10, updatedAt: 1 }] } };
  mocks.functional.mockResolvedValueOnce(false);
  expect((await post("reader-a", importCommand)).status).toBe(403);
  expect(await (await get("reader-a")).json()).toEqual({ state: DEFAULT_READER_STATE, revision: 0 });
  expect((await post("reader-a", importCommand)).status).toBe(200);
  await Promise.all([
    post("reader-a", { action: "article", article, saved: true }),
    post("reader-a", { action: "article", article, progress: 85 }),
    post("reader-a", { action: "article", article, progress: 50 }),
  ]).then((responses) => responses.forEach((response) => expect(response.status).toBe(200)));
  await post("reader-a", importCommand);
  await post("reader-a", { action: "article", article, progress: 99, automatic: true });
  const reader = await get("reader-a");
  expect(reader.headers.get("cache-control")).toBe("private, no-store");
  expect(await reader.json()).toMatchObject({ state: { entries: [{ id: article.id, progress: 85, savedAt: expect.any(Number) }] } });
  mocks.auth.mockResolvedValue({ userId: "reader-b" });
  expect((await post("reader-a", importCommand)).status).toBe(403);
  mocks.authorized.mockRejectedValueOnce(new Error("database disconnected"));
  expect((await get("reader-b")).status).toBe(503);
  expect(await (await get("reader-b")).json()).toEqual({ state: DEFAULT_READER_STATE, revision: 0 });
  mocks.auth.mockResolvedValue({ userId: "reader-a" });
  expect(await (await get("reader-a")).json()).toMatchObject({ state: { entries: [{ id: article.id, progress: 85 }] } });
});

it.skipIf(!hasTestPostgres)("deletes private state on a signed-event command and ignores duplicate or stale profile events", async () => {
  const userId = "reader-to-delete";
  mocks.auth.mockResolvedValue({ userId });
  await post(userId, { action: "theme", value: "dark" });
  const deletion = {
    eventId: "del_1", eventType: "user.deleted" as const, eventTimestampMs: 200,
    clerkUserId: userId, profileId: "legacy", displayName: null, avatarUrl: null, sourceUpdatedAtMs: null, deleted: true,
  };
  expect(await applyClerkProfileEvent(deletion, fixture.db)).toBe("deleted");
  expect(await applyClerkProfileEvent(deletion, fixture.db)).toBe("duplicate");
  expect(await applyClerkProfileEvent({ ...deletion, eventId: "old_event", eventType: "user.updated", eventTimestampMs: 100, deleted: false }, fixture.db)).toBe("stale");
  expect(await (await get(userId)).json()).toEqual({ state: DEFAULT_READER_STATE, revision: 0 });
});
