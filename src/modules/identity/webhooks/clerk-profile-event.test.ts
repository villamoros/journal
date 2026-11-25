import { describe, expect, it } from "vitest";

import { buildClerkProfileCommand } from "./clerk-profile-event";

describe("Clerk profile event mapping", () => {
  it("maps only the minimal profile fields", () => {
    const command = buildClerkProfileCommand(
      {
        type: "user.updated",
        timestamp: 200,
        data: {
          id: "user_123",
          first_name: "Juan",
          last_name: "Villamoros",
          image_url: "https://img.clerk.com/avatar.png",
          updated_at: 190,
          email_addresses: [{ email_address: "private@example.com" }],
          private_metadata: { secret: true },
        },
      },
      "msg_123",
      "01900000-0000-7000-8000-000000000001",
    );

    expect(command).toMatchObject({
      clerkUserId: "user_123",
      displayName: "Juan Villamoros",
      sourceUpdatedAtMs: 190,
      deleted: false,
    });
    expect(command).not.toHaveProperty("email");
    expect(command).not.toHaveProperty("private_metadata");
  });

  it("maps deletions without recreating profile data", () => {
    expect(
      buildClerkProfileCommand(
        { type: "user.deleted", timestamp: 300, data: { id: "user_123" } },
        "msg_delete",
        "01900000-0000-7000-8000-000000000002",
      ),
    ).toMatchObject({
      clerkUserId: "user_123",
      deleted: true,
      displayName: null,
    });
  });

  it("ignores unrelated Clerk events", () => {
    expect(
      buildClerkProfileCommand(
        { type: "session.created", timestamp: 400, data: {} },
        "msg_session",
        "01900000-0000-7000-8000-000000000003",
      ),
    ).toBeNull();
  });
});
