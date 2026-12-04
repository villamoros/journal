import { afterEach, describe, expect, it, vi } from "vitest";

import { isOwner } from "./owner-policy";
import { requireStudioPageOwner } from "@/modules/studio/service";

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth }));

afterEach(() => vi.unstubAllEnvs());

describe("owner authorization", () => {
  it("accepts only the configured Clerk user", () => {
    expect(isOwner("user_owner", "user_owner")).toBe(true);
    expect(isOwner("user_reader", "user_owner")).toBe(false);
    expect(isOwner(null, "user_owner")).toBe(false);
  });

  it("fails closed when owner configuration is empty", () => {
    expect(isOwner("user_owner", "")).toBe(false);
  });

  it.each([null, "user_reader", "user_owner"])("applies the Studio page guard for session %s", async (userId) => {
    vi.stubEnv("OWNER_CLERK_USER_ID", "user_owner");
    auth.mockResolvedValue({ userId });
    if (userId === "user_owner") await expect(requireStudioPageOwner()).resolves.toBe(userId);
    else await expect(requireStudioPageOwner()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });
});
