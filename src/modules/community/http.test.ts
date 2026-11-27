import { describe, expect, it } from "vitest";

import { assertSameOrigin, readCommunityJson } from "./http";

describe("community HTTP input", () => {
  const url = "https://journal.example.test/api/community";

  it("only accepts same-origin mutations", () => {
    expect(() => assertSameOrigin(new Request(url))).toThrow("invalid_origin");
    expect(() => assertSameOrigin(new Request(url, { headers: { origin: "https://other.example.test" } }))).toThrow("invalid_origin");
    expect(() => assertSameOrigin(new Request(url, { headers: { origin: new URL(url).origin } }))).not.toThrow();
  });

  it("caps actual body bytes and rejects malformed JSON", async () => {
    const request = (body: string) => new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body });
    await expect(readCommunityJson(request('{"action":"reply"}'))).resolves.toEqual({ action: "reply" });
    await expect(readCommunityJson(request("x".repeat(20_001)))).rejects.toThrow("body_too_large");
    await expect(readCommunityJson(request("{"))).rejects.toThrow("invalid_body");
  });
});
