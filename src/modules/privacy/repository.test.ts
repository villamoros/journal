import { expect, it, vi } from "vitest";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { LEGAL_VERSION, localRedirect, privacyCommand } from "./contracts";
import { createPrivacyRepository, newPrivacyToken } from "./repository";

vi.mock("server-only", () => ({}));

it("requires separate affirmative authorization and refuses to redirect outside the Journal", () => {
  const account = { scope: "account", terms: true, authorize: true, surface: "account-form", locale: "es", version: LEGAL_VERSION };
  expect(privacyCommand.safeParse(account).success).toBe(true);
  expect(privacyCommand.safeParse({ ...account, authorize: false }).success).toBe(false);
  expect(privacyCommand.safeParse({ ...account, clerkUserId: "other" }).success).toBe(false);
  expect(localRedirect("/en/my-space/library")).toBe("/en/my-space/library");
  expect(localRedirect("//example.com")).toBe("/es/mi-espacio/biblioteca");
});

it.skipIf(!hasTestPostgres)("records consent and withdrawal independently and binds a pending authorization once", async () => {
  const fixture = await testPostgres();
  try {
    const repository = createPrivacyRepository(fixture.db);
    const token = newPrivacyToken();
    const base = { locale: "es", version: LEGAL_VERSION } as const;
    expect(await repository.cookies(token)).toBeNull();
    await repository.record(token, null, { ...base, scope: "cookies", decision: "functional", surface: "banner" });
    expect(await repository.cookies(token)).toBe("functional");
    await repository.record(token, null, { ...base, scope: "cookies", decision: "essential", surface: "preferences" });
    expect(await repository.cookies(token)).toBe("essential");
    expect(await repository.account("reader-a", token)).toBe(false);
    await repository.record(token, null, { ...base, scope: "account", terms: true, authorize: true, surface: "account-form" });
    expect(await repository.pendingAccount(token)).toBe(true);
    expect(await repository.account("reader-a", token)).toBe(true);
    expect(await repository.account("reader-a")).toBe(true);
    expect(await repository.account("reader-b", token)).toBe(false);
    expect(await repository.pendingAccount(token)).toBe(false);
    expect((await repository.list(1, "account")).entries).toEqual([
      expect.objectContaining({ scope: "account", decision: "authorized", clerk_user_id: "reader-a", recorded_at: expect.any(Date) }),
    ]);
    expect((await repository.list(1, "cookies")).entries.map(({ surface }) => surface)).toEqual(["preferences", "banner"]);
  } finally {
    await fixture.close();
  }
});
