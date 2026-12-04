import { afterEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), repository: vi.fn(), create: vi.fn(), mutate: vi.fn(), revalidatePath: vi.fn(),
  postgres: vi.fn(), after: vi.fn(), publicDetail: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/modules/studio/service", () => ({ studioRepository: mocks.repository }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, revalidateTag: vi.fn() }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/modules/editorial/articles/article-service", () => ({ queryPublishedDetail: mocks.publicDetail }));
vi.mock("@/shared/db/postgres", async (original) => ({
  ...await original<typeof import("@/shared/db/postgres")>(), postgres: mocks.postgres,
}));

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("requires the owner to delete an edition and invalidates the public catalog after deletion", async () => {
  vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  const body = { ...command, action: "delete", id: "edition123", revision: "2026-11-27T12:00:00.000Z" };
  const { title, ...deletion } = body;
  expect(title).toBe(command.title);
  mocks.auth.mockResolvedValue({ userId: "reader" });
  expect((await POST(deleteRequest())).status).toBe(403);
  expect(mocks.repository).not.toHaveBeenCalled();

  mocks.auth.mockResolvedValue({ userId: "owner" });
  mocks.repository.mockReturnValue({ mutate: mocks.mutate });
  mocks.mutate.mockResolvedValue(body.revision);
  const response = await POST(deleteRequest());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ deleted: true });
  expect(mocks.mutate).toHaveBeenCalledWith(deletion);
  expect(mocks.revalidatePath).toHaveBeenCalledWith("/es/articulos/arquitectura-modular");

  function deleteRequest() {
    return new Request(`${origin}/api/studio`, {
      method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(deletion),
    });
  }
});

const origin = "https://journal.example.test";
const command = { action: "create", slug: "arquitectura-modular", locale: "es", title: "Arquitectura modular" };

function post(body: Record<string, unknown> = command, requestOrigin = origin) {
  return POST(new Request(`${origin}/api/studio`, {
    method: "POST", headers: { origin: requestOrigin, "content-type": "application/json" }, body: JSON.stringify(body),
  }));
}

it("allows an editorial mutation only from the configured owner and the same origin", async () => {
  vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  mocks.auth.mockResolvedValue({ userId: "owner" });
  expect((await post(command, "https://elsewhere.example.test")).status).toBe(403);
  mocks.auth.mockResolvedValue({ userId: null });
  expect((await post()).status).toBe(401);
  mocks.auth.mockResolvedValue({ userId: "reader" });
  expect((await post()).status).toBe(403);
  mocks.auth.mockResolvedValue({ userId: "owner" });
  expect((await post({ ...command, slug: "in válido" })).status).toBe(400);
  expect(mocks.repository).not.toHaveBeenCalled();

  mocks.repository.mockReturnValue({ create: mocks.create });
  mocks.create.mockResolvedValue("edition123");
  const response = await post();
  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.repository).toHaveBeenCalledWith(true);
  expect(mocks.create).toHaveBeenCalledWith(command);
});

it.skipIf(!hasTestPostgres)("replays confirmed imports and rejects stale edits and duplicate submissions", async () => {
  const { db, close } = await testPostgres();
  try {
    vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
    vi.stubEnv("DATABASE_URL", "configured-for-test");
    mocks.auth.mockResolvedValue({ userId: "owner" });
    mocks.postgres.mockReturnValue(db);
    mocks.repository.mockReturnValue({ mutate: mocks.mutate });
    const revision = "2026-11-27T12:00:00.000Z";
    const nextRevision = "2026-11-27T12:01:00.000Z";
    const input = { action: "importMarkdown", id: "edition123", operationId: randomUUID(), revision, markdown: "# Título\n\nTexto" };
    mocks.mutate.mockImplementation(async () => {
      const racing = await post({ ...input, operationId: randomUUID() });
      expect(racing.status).toBe(409);
      expect(await racing.json()).toEqual({ error: "import_confirmation_pending" });
      return nextRevision;
    });
    expect(await (await post(input)).json()).toEqual({ revision: nextRevision });
    expect(await (await post(input)).json()).toEqual({ revision: nextRevision });
    expect(await (await post({ ...input, operationId: randomUUID() })).json()).toEqual({ revision: nextRevision });
    expect(await (await post({ ...input, markdown: "Otro archivo" })).json()).toEqual({ error: "import_operation_mismatch" });
    const save = { action: "save", id: input.id, revision, title: "Título", dek: "", excerpt: "", seoTitle: "", seoDescription: "" };
    expect(await (await post(save)).json()).toEqual({ error: "revision_conflict" });
    expect(mocks.mutate).toHaveBeenCalledTimes(1);

    const interrupted = { ...input, operationId: randomUUID(), id: "edition456" };
    mocks.mutate.mockRejectedValue(new Error("Provider response was lost"));
    expect((await post(interrupted)).status).toBe(503);
    expect(await (await post(interrupted)).json()).toEqual({ error: "import_confirmation_pending" });
    expect(await (await post({ ...interrupted, operationId: randomUUID(), markdown: "Otro texto" })).json())
      .toEqual({ error: "import_confirmation_pending" });
    expect(mocks.mutate).toHaveBeenCalledTimes(2);
    expect(await db.query("SELECT fingerprint FROM studio_import_operations WHERE operation_id = $1", [input.operationId]))
      .toMatchObject({ rows: [{ fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/) }] });
  } finally {
    await close();
  }
});

it("correlates publication with the visibility of the same revision", async () => {
  vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  vi.stubEnv("DATABASE_URL", "");
  mocks.auth.mockResolvedValue({ userId: "owner" });
  mocks.repository.mockReturnValue({ mutate: mocks.mutate });
  const revision = "2026-11-27T12:00:00.000Z";
  const nextRevision = "2026-11-27T12:01:00.000Z";
  mocks.mutate.mockResolvedValue(nextRevision);
  mocks.publicDetail.mockResolvedValue({ updatedAt: revision });

  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const response = await post({ action: "publish", id: "edition123", revision, locale: "es", slug: command.slug });
    expect(response.status).toBe(200);
    expect(mocks.publicDetail).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.publicDetail).toHaveBeenCalledWith("es", command.slug);
    const published = JSON.parse(info.mock.calls[0][0]);
    expect(JSON.parse(warn.mock.calls[0][0])).toMatchObject({
      requestId: published.requestId, editionId: "edition123", operation: "studio.public_visibility",
      result: "visibility_mismatch", durationMs: expect.any(Number),
    });
  } finally {
    info.mockRestore();
    warn.mockRestore();
  }
});
