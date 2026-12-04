import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { communityCommand, editWindowMs } from "./contracts";
import { createCommunityRepository } from "./repository";

vi.mock("server-only", () => ({}));

const a = { id: "reader-a", name: "Reader A", owner: false };
const b = { id: "reader-b", name: "Reader B", owner: false };
const owner = { id: "owner", name: "Owner", owner: true };
const epoch = 1_800_000_000_000;
const post = { action: "publish", locale: "es", kind: "question", title: "Pregunta editorial", tags: ["arquitectura"], body: "Texto de una publicación." } as const;
const esFeed = { view: "feed", locale: "es", page: 1 } as const;

describe.skipIf(!hasTestPostgres)("community repository", () => {
  let fixture: Awaited<ReturnType<typeof testPostgres>>;
  let repository: ReturnType<typeof createCommunityRepository>;

  beforeEach(async () => {
    fixture = await testPostgres();
    repository = createCommunityRepository(fixture.db);
  });
  afterEach(async () => { await fixture?.close(); });

  const publish = () => repository.mutate(a, { ...post, tags: [...post.tags] }, undefined, epoch);

  it("shares visible threads, filters by type and tag, and exposes no Clerk IDs", async () => {
    const id = await publish();
    await repository.mutate(b, { action: "reply", threadId: id, body: "Respuesta compartida." }, undefined, epoch);
    const result = await repository.list({ ...esFeed, kind: "question", tag: "arquitectura" }, null);
    expect(result.entries).toMatchObject([{ id, replyCount: 1, canEdit: false, canReport: false }]);
    expect(await repository.activity(epoch, epoch + 1)).toMatchObject([{ comments: 0, replies: 1, threads: 1 }]);
    expect(await repository.activity(epoch - 1, epoch)).toEqual([]);
    expect(await repository.pendingReports()).toBe(0);
    expect(JSON.stringify(result)).not.toContain(a.id);
    expect((await repository.list({ ...esFeed, locale: "en" }, null)).entries).toEqual([]);
    expect((await repository.list({ view: "thread", id, page: 1 }, a.id)).entries).toMatchObject([{ kind: "reply", canReport: true }]);
  });

  it("requires authorship, enforces the edit window, and withdraws a thread and replies", async () => {
    const id = await publish();
    const replyId = await repository.mutate(b, { action: "reply", threadId: id, body: "Respuesta visible." }, undefined, epoch);
    await expect(repository.mutate(b, { action: "edit", id, body: "Intento ajeno." }, undefined, epoch)).rejects.toThrow("not_author");
    await expect(repository.mutate(a, { action: "edit", id, body: "Demasiado tarde." }, undefined, epoch + editWindowMs + 1)).rejects.toThrow("edit_window_closed");
    await repository.mutate(a, { action: "edit", id, title: "Pregunta actualizada", body: "Texto actualizado." }, undefined, epoch + 1);
    expect((await repository.list(esFeed, null)).entries[0].title).toBe("Pregunta actualizada");
    await repository.mutate(a, { action: "remove", id }, undefined, epoch + 2);
    expect((await repository.list(esFeed, null)).entries).toEqual([]);
    await expect(repository.list({ view: "thread", id, page: 1 }, b.id)).rejects.toThrow("entry_missing");
    await expect(repository.mutate(b, { action: "edit", id: replyId, body: "Respuesta retirada." }, undefined, epoch + 3)).rejects.toThrow("entry_missing");
  });

  it("deduplicates reports without hiding, verifies moderation permissions, and audits hide and restore", async () => {
    const id = await publish();
    const report = { action: "report", id, reason: "Requiere revisión." } as const;
    await repository.mutate(b, report, undefined, epoch + 1);
    expect(await repository.pendingReports()).toBe(1);
    await expect(repository.mutate(b, report, undefined, epoch + 2)).rejects.toThrow("already_reported");
    expect((await repository.list(esFeed, null)).entries).toHaveLength(1);
    await expect(repository.moderationQueue(b, 1)).rejects.toThrow("owner_required");
    expect((await repository.moderationQueue(owner, 1)).entries[0].reports).toHaveLength(1);
    const hide = { action: "moderate", id, decision: "hide", reason: "Decisión del propietario." } as const;
    await expect(repository.mutate(b, hide)).rejects.toThrow("owner_required");
    await repository.mutate(owner, hide, undefined, epoch + 3);
    expect(await repository.pendingReports()).toBe(0);
    expect((await repository.list(esFeed, b.id)).entries).toEqual([]);
    await expect(repository.mutate(a, { action: "edit", id, body: "Cambio tras revisión." }, undefined, epoch + 4)).rejects.toThrow("entry_missing");
    await expect(repository.mutate(owner, hide, undefined, epoch + 5)).rejects.toThrow("already_reviewed");
    await repository.mutate(owner, { ...hide, decision: "restore", reason: "El reporte se resolvió." }, undefined, epoch + 6);
    expect((await repository.list(esFeed, null)).entries).toHaveLength(1);
    expect((await fixture.db.query("SELECT actor_id, decision, reason, created_at FROM community_audit ORDER BY created_at")).rows).toMatchObject([
      { actor_id: owner.id, decision: "hide", reason: hide.reason, created_at: String(epoch + 3) },
      { actor_id: owner.id, decision: "restore", created_at: String(epoch + 6) },
    ]);
  });

  it("binds comments to a verified edition and scopes the reader history", async () => {
    const command = { action: "comment", locale: "es", slug: "decisiones", body: "Comentario propio." } as const;
    await expect(repository.mutate(a, command)).rejects.toThrow("article_missing");
    await repository.mutate(a, command, { id: "edition-es", title: "Decisiones" }, epoch);
    const query = { view: "article", locale: "es", slug: "decisiones", page: 1 } as const;
    expect((await repository.list(query, null, "edition-es")).entries).toHaveLength(1);
    expect((await repository.list(query, null, "other-edition")).entries).toEqual([]);
    expect((await repository.list({ view: "mine", page: 1 }, b.id)).entries).toEqual([]);
    expect((await repository.list({ view: "mine", page: 1 }, a.id)).entries).toHaveLength(1);
    await expect(repository.list({ view: "mine", page: 1 }, null)).rejects.toThrow("sign_in_required");
  });

  it("limits writes by account and rejects repeated posts", async () => {
    await publish();
    await expect(publish()).rejects.toThrow("duplicate_entry");
    for (let index = 0; index < 11; index++) await repository.mutate(a, { ...post, tags: [], body: `Otra publicación ${index}.` }, undefined, epoch);
    await expect(repository.mutate(a, { ...post, tags: [], body: "Excede el límite." }, undefined, epoch + 1)).rejects.toThrow("rate_limited");
    await expect(repository.mutate(b, { ...post, tags: [], body: "Una cuenta diferente." }, undefined, epoch + 1)).resolves.toEqual(expect.any(String));
  });

  it("normalizes tags, rejects spoofed authors and bounds body size", async () => {
    const valid = communityCommand.parse({ ...post, tags: ["React", "react", "C++"], body: "<strong>Solo texto</strong>" });
    expect(valid).toMatchObject({ tags: ["react", "c++"], body: "<strong>Solo texto</strong>" });
    expect(communityCommand.safeParse({ ...post, authorId: b.id }).success).toBe(false);
    expect(communityCommand.safeParse({ ...post, body: "a".repeat(4001) }).success).toBe(false);
  });
});
