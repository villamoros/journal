import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), repository: vi.fn(), create: vi.fn(), mutate: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/modules/studio/service", () => ({ studioRepository: mocks.repository }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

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

function post(body = command, requestOrigin = origin) {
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
