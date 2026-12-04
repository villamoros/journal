import { describe, expect, it } from "vitest";

import { parseHygraphEvent, updatesPublicEditorial } from "./hygraph-event";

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

  it("invalidates public surfaces for publishing and withdrawal events and ignores draft edits", () => {
    expect(updatesPublicEditorial({ operation: "publish" })).toBe(true);
    expect(updatesPublicEditorial({ operation: "unpublish", stage: "DRAFT" })).toBe(true);
    expect(updatesPublicEditorial({ operation: "UPDATE", stage: "DRAFT" })).toBe(false);
    expect(updatesPublicEditorial({ operation: "UPDATE", stage: "PUBLISHED" })).toBe(true);
  });
});
