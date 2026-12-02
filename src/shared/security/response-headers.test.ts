import { expect, it } from "vitest";
import { journalSecurityHeaders } from "./response-headers";

it("applies baseline protections and reports CSP until explicitly enabled", () => {
  const key = `pk_test_${Buffer.from("clerk.example.test$").toString("base64")}`;
  const env = { NODE_ENV: "production" as const, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: key };
  const headers = new Headers(journalSecurityHeaders(env).map(({ key, value }) => [key, value]));
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("x-frame-options")).toBe("DENY");
  expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  expect(headers.get("permissions-policy")).toContain("camera=()");
  expect(headers.has("content-security-policy")).toBe(false);
  const policy = headers.get("content-security-policy-report-only");
  expect(policy).toContain("https://clerk.example.test");
  expect(policy).toContain("https://www.youtube-nocookie.com https://player.vimeo.com");
  expect(policy).not.toContain("unsafe-eval");
  expect(journalSecurityHeaders({ ...env, JOURNAL_CSP_MODE: "enforce" })).toContainEqual(
    { key: "Content-Security-Policy", value: policy });
});
