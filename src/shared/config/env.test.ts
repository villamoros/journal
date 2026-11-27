import { describe, expect, it } from "vitest";

import { getIntegrationStatus, readServerEnv } from "./env";

describe("server environment", () => {
  it("uses the Bogotá timezone by default", () => {
    expect(readServerEnv({}).APP_TIMEZONE).toBe("America/Bogota");
  });

  it("reports missing integrations without exposing values", () => {
    const status = getIntegrationStatus({
      DATABASE_URL: "postgresql://journal:secret@localhost/journal",
    });

    expect(status.postgres).toEqual({ configured: true, missing: [] });
    expect(status.clerk.configured).toBe(false);
    expect(status.clerk.missing).toContain("CLERK_SECRET_KEY");
    expect(JSON.stringify(status)).not.toContain("secret");
  });

  it("rejects malformed URLs", () => {
    expect(() => readServerEnv({ HYGRAPH_CONTENT_API_URL: "not-a-url" })).toThrow();
  });
});
