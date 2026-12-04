import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ auth: vi.fn(), record: vi.fn(), warn: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("@/modules/privacy/repository", async (original) => ({
  ...await original<typeof import("@/modules/privacy/repository")>(),
  privacyRepository: () => ({ record: mocks.record }),
}));
vi.mock("@/shared/observability/logger", () => ({ logger: { warn: mocks.warn } }));

import { LEGAL_VERSION } from "@/modules/privacy/contracts";
import { POST } from "./route";

const origin = "http://localhost:3000";
const cookieDecision = { scope: "cookies", decision: "essential", surface: "banner", locale: "es", version: LEGAL_VERSION };
const authorization = { scope: "account", terms: true, authorize: true, surface: "account-form", locale: "es", version: LEGAL_VERSION };

function post(body: object) {
  return POST(new Request(`${origin}/api/privacy`, {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
  }));
}

afterEach(() => vi.resetAllMocks());

it("records the browser choice if Clerk cannot resolve the session, keeping account authorization separate", async () => {
  mocks.auth.mockRejectedValue(new Error("Session provider unavailable"));
  const cookie = await post(cookieDecision);
  expect(cookie.status).toBe(200);
  expect(cookie.headers.get("set-cookie")).toContain("vj_privacy=");
  expect(cookie.headers.getSetCookie()).toEqual(expect.arrayContaining([expect.stringMatching(/^vj_functional=;.*Max-Age=0/)]));
  expect(mocks.record).toHaveBeenCalledWith(expect.any(String), null, cookieDecision);

  const account = await post(authorization);
  expect(account.status).toBe(503);
  expect(account.headers.has("set-cookie")).toBe(false);
  const { requestId } = await account.json();
  expect(mocks.warn).toHaveBeenCalledWith({ requestId, operation: "privacy.session", reason: "unexpected" });
  expect(mocks.record).toHaveBeenCalledTimes(1);
});

it("sets the bootstrap marker only after saving functional consent", async () => {
  mocks.auth.mockResolvedValue({ userId: null });
  const response = await post({ ...cookieDecision, decision: "functional" });
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual(expect.arrayContaining([
    expect.stringMatching(new RegExp(`^vj_functional=${LEGAL_VERSION};.*HttpOnly`)),
  ]));
});

it("returns a searchable reference for a failed write and emits no consent cookie before persistence", async () => {
  mocks.auth.mockResolvedValue({ userId: "test-account" });
  mocks.record.mockRejectedValue(Object.assign(new Error("Database details"), { code: "42P01" }));
  const response = await post(cookieDecision);
  expect(response.status).toBe(503);
  expect(response.headers.has("set-cookie")).toBe(false);
  const { error, requestId } = await response.json();
  expect(error).toBe("privacy_unavailable");
  expect(mocks.warn).toHaveBeenCalledWith({ requestId, operation: "privacy.write", reason: "42P01" });
  expect(mocks.record).toHaveBeenCalledWith(expect.any(String), "test-account", cookieDecision);
});
