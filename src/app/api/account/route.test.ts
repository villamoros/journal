import { afterEach, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth }));

import { GET } from "./route";

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

it.each([
  ["owner", true],
  ["reader", false],
  [null, false],
])("returns only the Studio navigation permission for account %s", async (userId, studio) => {
  vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  auth.mockResolvedValue({ userId });

  const response = await GET();
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ studio });
});
