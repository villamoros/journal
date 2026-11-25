import { describe, expect, it } from "vitest";

import { getIntegrationStatus, readServerEnv } from "./env";

describe("server environment", () => {
  it("uses the Bogotá timezone by default", () => {
    expect(readServerEnv({}).APP_TIMEZONE).toBe("America/Bogota");
  });

  it("reports missing integrations without exposing values", () => {
    const status = getIntegrationStatus({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
      SUPABASE_SECRET_KEY: "secret",
    });

    expect(status.supabase).toEqual({ configured: true, missing: [] });
    expect(status.clerk.configured).toBe(false);
    expect(status.clerk.missing).toContain("CLERK_SECRET_KEY");
    expect(JSON.stringify(status)).not.toContain("secret");
  });

  it("rejects malformed URLs", () => {
    expect(() => readServerEnv({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url" })).toThrow();
  });
});
