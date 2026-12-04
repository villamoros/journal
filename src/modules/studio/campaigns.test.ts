import { afterEach, expect, it, vi } from "vitest";
import { studioCampaigns } from "./operations-data";

vi.mock("server-only", () => ({}));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("distinguishes missing, rejected and empty Brevo results", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ code: "unauthorized" }, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ count: 0 })).mockResolvedValueOnce(Response.json({ count: 3 }));
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("BREVO_API_KEY", "");
  await expect(studioCampaigns()).resolves.toEqual({ status: "unconfigured" });
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv("BREVO_API_KEY", "test-key");
  await expect(studioCampaigns()).resolves.toEqual({ status: "denied" });
  await expect(studioCampaigns()).resolves.toEqual({ status: "ready", campaigns: [] });
  await expect(studioCampaigns()).rejects.toThrow("brevo_incomplete_response");
});
