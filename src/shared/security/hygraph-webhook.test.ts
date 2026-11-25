import { describe, expect, it } from "vitest";

import {
  createHygraphSignature,
  parseHygraphSignature,
  verifyHygraphWebhookSignature,
} from "./hygraph-webhook";

const secret = "test-only-secret";
const rawBody = JSON.stringify({ operation: "PUBLISH", data: { id: "entry-1" } });
const timestamp = 1_700_000_000_000;

function createHeader(body = rawBody): string {
  const signature = createHygraphSignature(body, "master", timestamp, secret);
  return `sign=${signature}, env=master, t=${timestamp}`;
}

describe("Hygraph webhook signatures", () => {
  it("parses signatures that contain base64 padding", () => {
    expect(parseHygraphSignature(createHeader())).toMatchObject({
      environmentName: "master",
      timestamp,
    });
  });

  it("accepts a current valid signature", () => {
    expect(
      verifyHygraphWebhookSignature({
        rawBody,
        signatureHeader: createHeader(),
        secret,
        now: timestamp,
      }),
    ).toBe(true);
  });

  it("rejects modified payloads", () => {
    expect(
      verifyHygraphWebhookSignature({
        rawBody: `${rawBody} `,
        signatureHeader: createHeader(),
        secret,
        now: timestamp,
      }),
    ).toBe(false);
  });

  it("rejects stale signatures", () => {
    expect(
      verifyHygraphWebhookSignature({
        rawBody,
        signatureHeader: createHeader(),
        secret,
        now: timestamp + 10 * 60 * 1_000,
      }),
    ).toBe(false);
  });
});
