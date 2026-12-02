import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";
import { GET as getLiveness } from "./live/route";
import { GET as getDiagnostics } from "./diagnostics/route";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  hygraph: vi.fn(),
  auth: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/db/postgres", () => ({ postgres: () => ({ query: mocks.query }) }));
vi.mock("@/shared/graphql/hygraph", () => ({ executeHygraphQuery: mocks.hygraph }));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));

function configured() {
  vi.stubEnv("DATABASE_URL", "postgresql://journal:secret@localhost/journal");
  vi.stubEnv("HYGRAPH_CONTENT_API_URL", "https://example.com/content");
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_fixture");
  vi.stubEnv("CLERK_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("OWNER_CLERK_USER_ID", "owner");
  vi.stubEnv("BREVO_API_KEY", "newsletter_fixture");
  vi.stubEnv("BREVO_WEBHOOK_SECRET", "");
  mocks.query.mockResolvedValue({ rows: [{ ready: true }] });
  mocks.hygraph.mockResolvedValue({ articleEditions: [] });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
}

describe("health endpoints", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("returns a non-cacheable public status while hiding integration details", async () => {
    configured();
    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-request-id")).toBe(body.requestId);
    expect(body).toEqual({ status: "ok", ready: true, requestId: expect.any(String) });
  });

  it("reports a missing newsletter credential without blocking readiness", async () => {
    configured();
    vi.stubEnv("BREVO_API_KEY", "");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "degraded", ready: true });
  });

  it("fails readiness when the database schema is incomplete", async () => {
    configured();
    mocks.query.mockResolvedValueOnce({ rows: [{ ready: false }] });
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "unavailable", ready: false });
  });

  it("fails readiness when the published editorial query is unavailable", async () => {
    configured();
    mocks.hygraph.mockRejectedValueOnce(new Error("provider unavailable"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "unavailable", ready: false });
  });

  it("checks liveness independently of the providers", async () => {
    const response = getLiveness();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.hygraph).not.toHaveBeenCalled();
  });

  it("does not probe providers for anonymous users or readers requesting diagnostics", async () => {
    configured();
    mocks.auth.mockResolvedValueOnce({ userId: null }).mockResolvedValueOnce({ userId: "reader" });
    expect((await getDiagnostics()).status).toBe(401);
    expect((await getDiagnostics()).status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.hygraph).not.toHaveBeenCalled();
  });

  it("returns detailed checks to the owner without credential values", async () => {
    configured();
    mocks.auth.mockResolvedValue({ userId: "owner" });
    const response = await getDiagnostics();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body.checks).toEqual({ database: true, editorial: true, clerkConfigured: true, newsletterConfigured: true });
    expect(body.integrations.brevo.missing).toContain("BREVO_WEBHOOK_SECRET");
    expect(JSON.stringify(body)).not.toMatch(/secret@|sk_test_fixture|newsletter_fixture/);
  });
});
