import { describe, expect, it } from "vitest";

import { parseArticleListQuery, parseArticleSlug } from "./article-contract";

describe("article query contract", () => {
  it("applies safe pagination defaults", () => {
    expect(parseArticleListQuery(new URLSearchParams())).toEqual({
      locale: "es",
      page: 1,
      limit: 12,
    });
  });

  it("accepts supported filters", () => {
    const query = new URLSearchParams({
      locale: "en",
      page: "3",
      limit: "20",
      discipline: "software-architecture",
      series: "foundations",
    });

    expect(parseArticleListQuery(query)).toEqual({
      locale: "en",
      page: 3,
      limit: 20,
      discipline: "software-architecture",
      series: "foundations",
    });
  });

  it("rejects oversized pages and unsafe slugs", () => {
    expect(() => parseArticleListQuery(new URLSearchParams({ limit: "100" }))).toThrow();
    expect(() => parseArticleSlug("../draft")).toThrow();
  });
});
