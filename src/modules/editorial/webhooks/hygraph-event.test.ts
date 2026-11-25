import { describe, expect, it } from "vitest";

import { parseHygraphEvent } from "./hygraph-event";

describe("Hygraph event metadata", () => {
  it("keeps only routing metadata and produces a stable idempotency key", () => {
    const body = JSON.stringify({
      operation: "PUBLISH",
      stage: "PUBLISHED",
      model: { apiId: "ArticleEdition" },
      data: {
        id: "hygraph-1",
        editionId: "01900000-0000-7000-8000-000000000001",
        title: "This content must not be copied to the event metadata",
      },
    });

    const first = parseHygraphEvent(body, "signature");
    const second = parseHygraphEvent(body, "signature");

    expect(first.idempotencyKey).toBe(second.idempotencyKey);
    expect(first.eventType).toBe("ArticleEdition.PUBLISH");
    expect(first.metadata).not.toHaveProperty("title");
  });
});
