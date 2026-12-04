import { createHmac, randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/clerk/route";
import { createCommunityRepository } from "@/modules/community/repository";
import { applyClerkProfileEvent } from "@/modules/identity/webhooks/profile-repository";
import { createReaderRepository } from "@/modules/reader/postgres";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { LEGAL_VERSION } from "./contracts";
import { createPrivacyRepository, newPrivacyToken } from "./repository";

vi.mock("server-only", () => ({}));
const { postgres } = vi.hoisted(() => ({ postgres: vi.fn() }));
vi.mock("@/shared/db/postgres", async (original) => ({
  ...await original<typeof import("@/shared/db/postgres")>(), postgres,
}));

function deletionRequest(id: string, userId: string, key: Buffer) {
  const time = Date.now();
  const timestamp = Math.floor(time / 1000);
  const body = JSON.stringify({ type: "user.deleted", timestamp: time, data: { id: userId } });
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
  return new NextRequest("https://journal.example.test/api/webhooks/clerk", {
    method: "POST", body, headers: { "svix-id": id, "svix-timestamp": String(timestamp), "svix-signature": `v1,${signature}` },
  });
}

it.skipIf(!hasTestPostgres)("suppresses one deleted account, preserves browser choice and records a single de-identified receipt of execution", async () => {
  const { db, close } = await testPostgres();
  try {
    const privacy = createPrivacyRepository(db);
    const community = createCommunityRepository(db);
    const readers = createReaderRepository(db);
    const removed = { id: "user_fixture_a", name: "Fictional A", owner: false };
    const other = { id: "user_fixture_b", name: "Fictional B", owner: false };
    const token = newPrivacyToken();
    const legal = { locale: "es", version: LEGAL_VERSION } as const;
    const authorization = { ...legal, scope: "account", terms: true, authorize: true, surface: "account-form" } as const;
    await privacy.record(token, removed.id, authorization);
    await privacy.record(token, removed.id, { ...legal, scope: "cookies", decision: "essential", surface: "banner" });
    await privacy.record(newPrivacyToken(), other.id, authorization);
    await readers.update(removed.id, { action: "theme", value: "dark" });
    await readers.update(other.id, { action: "theme", value: "light" });
    const entry = { action: "publish", kind: "question", locale: "es", title: "Pregunta ficticia", body: "Un aporte ficticio", tags: [] } as const;
    const removedEntry = await community.mutate(removed, { ...entry, tags: ["ensayo"] });
    const otherEntry = await community.mutate(other, { ...entry, tags: [] });
    await community.mutate(removed, { action: "report", id: otherEntry, reason: "Motivo de prueba" });
    const profile = { clerkUserId: removed.id, profileId: "test", displayName: removed.name,
      avatarUrl: null, sourceUpdatedAtMs: 100, eventTimestampMs: 100, deleted: false, eventId: "create-fixture", eventType: "user.created" } as const;
    await applyClerkProfileEvent(profile, db);
    const eventId = "delete-fixture";
    const key = randomBytes(24);
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", `whsec_${key.toString("base64")}`);
    postgres.mockReturnValue(db);
    expect((await POST(deletionRequest(eventId, removed.id, randomBytes(24)))).status).toBe(400);
    expect((await readers.read(removed.id)).revision).toBe(1);
    const applied = await POST(deletionRequest(eventId, removed.id, key));
    expect(applied.status).toBe(200);
    expect(await applied.json()).toMatchObject({ outcome: "deleted" });
    expect(await (await POST(deletionRequest(eventId, removed.id, key))).json()).toMatchObject({ outcome: "duplicate" });
    expect(await applyClerkProfileEvent({ ...profile, eventId: "late-fixture" }, db)).toBe("stale");
    expect(await privacy.account(removed.id, token)).toBe(false);
    expect(await privacy.account(other.id, token)).toBe(true);
    expect(await privacy.cookies(token)).toBe("essential");
    await expect(privacy.record(token, removed.id, authorization)).rejects.toMatchObject({ code: "account_deleted" });
    await expect(community.mutate(removed, { ...entry, tags: [] })).rejects.toMatchObject({ code: "account_deleted" });
    await expect(readers.update(removed.id, { action: "theme", value: "dark" })).rejects.toThrow("reader_deleted");
    expect((await readers.read(other.id)).state.preferences.theme).toBe("light");
    expect((await readers.read(removed.id)).revision).toBe(0);
    const { rows } = await db.query("SELECT author_id, author_name, title, body, status FROM community_entries WHERE id = $1", [removedEntry]);
    expect(rows).toEqual([{ author_id: "[deleted]", author_name: "", title: null, body: "", status: "deleted" }]);
    expect((await db.query("SELECT 1 FROM community_reports WHERE reporter_id = $1", [removed.id])).rowCount).toBe(0);
    expect((await privacy.list(1, "account")).entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ clerk_user_id: null, detached: true }), expect.objectContaining({ clerk_user_id: other.id, detached: false }),
    ]));
    expect((await db.query("SELECT 1 FROM webhook_events WHERE metadata->>'clerk_user_id' = $1", [removed.id])).rowCount).toBe(0);
    expect(await privacy.recentSuppressions()).toEqual([
      expect.objectContaining({ reference: eventId, reader_states: 1, entries: 1, receipts: 1 }),
    ]);
  } finally {
    vi.unstubAllEnvs();
    await close();
  }
}, 20000);
