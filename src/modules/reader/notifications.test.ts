import { expect, it, vi } from "vitest";
import { createCommunityRepository } from "@/modules/community/repository";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { listNotifications, notifySeriesRelease, readNotifications, setSeriesFollow } from "./notifications";

vi.mock("server-only", () => ({}));

it.skipIf(!hasTestPostgres)("delivers replies and unique releases only to their intended accounts", async () => {
  const { db, close } = await testPostgres();
  try {
    const community = createCommunityRepository(db);
    const first = { id: "reader-a", name: "Reader A", owner: false };
    const second = { id: "reader-b", name: "Reader B", owner: false };
    await setSeriesFollow(first.id, "es", "arquitectura", true, db);
    const release = { editionId: "edition1", locale: "es", seriesKey: "arquitectura", title: "Novedad", href: "/es/articulos/novedad" };
    await Promise.all([notifySeriesRelease(release, db), notifySeriesRelease(release, db)]);
    const comment = await community.mutate(first, { action: "comment", locale: "es", slug: "novedad", body: "Mi comentario." },
      { id: "edition1", title: "Novedad" });
    const reply = await community.mutate(second, { action: "reply", threadId: comment, body: "Una respuesta." });
    expect(await listNotifications(second.id, true, db)).toEqual({ unread: 0, items: [] });
    const inbox = await listNotifications(first.id, true, db);
    expect(inbox.unread).toBe(2);
    expect(inbox.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "series", href: release.href }),
      expect.objectContaining({ kind: "reply", href: `/es/comunidad/${comment}` }),
    ]));
    await readNotifications(second.id, inbox.items[0].id, db);
    expect((await listNotifications(first.id, false, db)).unread).toBe(2);
    await community.mutate(second, { action: "remove", id: reply });
    expect((await listNotifications(first.id, false, db)).unread).toBe(1);
    await readNotifications(first.id, undefined, db);
    expect((await listNotifications(first.id, false, db)).unread).toBe(0);
  } finally { await close(); }
}, 20000);
