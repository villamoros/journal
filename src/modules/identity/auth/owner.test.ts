import { describe, expect, it } from "vitest";

import { isOwner } from "./owner-policy";

describe("owner authorization", () => {
  it("accepts only the configured Clerk user", () => {
    expect(isOwner("user_owner", "user_owner")).toBe(true);
    expect(isOwner("user_reader", "user_owner")).toBe(false);
    expect(isOwner(null, "user_owner")).toBe(false);
  });

  it("fails closed when owner configuration is empty", () => {
    expect(isOwner("user_owner", "")).toBe(false);
  });
});
