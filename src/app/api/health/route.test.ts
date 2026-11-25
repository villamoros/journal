import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

describe("GET /api/health", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a non-cacheable status without exposing secret values", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);

    const response = GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-request-id")).toBe(body.requestId);
    expect(["ok", "degraded"]).toContain(body.status);
    expect(JSON.stringify(body)).not.toContain("SUPABASE_SECRET_KEY=");
    expect(JSON.stringify(body)).not.toContain("HYGRAPH_WEBHOOK_SECRET=");
  });
});
