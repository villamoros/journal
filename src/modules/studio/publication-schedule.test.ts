import { expect, it, vi } from "vitest";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";
import { transaction } from "@/shared/db/postgres";
import { cancelPublication, publicationSchedule, runScheduledPublications, savePublicationSchedule } from "./publication-schedule";
import type { DraftEdition } from "./contracts";

vi.mock("server-only", () => ({}));

it.skipIf(!hasTestPostgres)("publishes due editions once while preserving future, cancelled and revised drafts", async () => {
  const { db, close } = await testPostgres();
  const revision = "2026-12-04T12:00:00.000Z";
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const base = { locale: "es", slug: "ejemplo", revision, at: future, owner: "owner" } as const;
  const draft = (id: string, updatedAt = revision): DraftEdition => ({
    id, updatedAt, slug: "ejemplo", routeKey: "es/ejemplo", language: "es", title: "Ejemplo",
    bodyBlocks: [{ id: "block1", __typename: "TextSection" }], published: [],
  });
  try {
    for (const id of ["due-edition", "future-edition", "changed-edition", "cancelled-edition", "retry-edition"]) {
      await transaction(db, (client) => savePublicationSchedule(client, draft(id), base));
    }
    await transaction(db, (client) => cancelPublication(client, "cancelled-edition"));
    await db.query(`UPDATE studio_publication_schedules SET scheduled_at = now() - interval '1 minute', retry_at = now() - interval '1 minute'
      WHERE edition_id IN ('due-edition', 'changed-edition')`);
    const get = vi.fn(async (id: string) => draft(id, id === "changed-edition" ? "2026-12-04T12:30:00.000Z" : revision));
    const mutate = vi.fn().mockResolvedValue(revision);
    const runs = await Promise.all([runScheduledPublications(db, { get, mutate }, "owner"), runScheduledPublications(db, { get, mutate }, "owner")]);
    expect(runs.flat()).toEqual(["due-edition"]);
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(await publicationSchedule("changed-edition", db)).toMatchObject({ status: "failed", error_code: "revision_conflict" });
    expect(await publicationSchedule("future-edition", db)).toMatchObject({ status: "pending" });
    expect(await publicationSchedule("cancelled-edition", db)).toBeUndefined();
    await db.query("UPDATE studio_publication_schedules SET scheduled_at = now() - interval '1 second', retry_at = now() - interval '1 second' WHERE edition_id = 'retry-edition'");
    mutate.mockRejectedValueOnce(new Error("temporary outage"));
    expect(await runScheduledPublications(db, { get, mutate }, "owner")).toEqual([]);
    expect(await publicationSchedule("retry-edition", db)).toMatchObject({ attempts: 1, status: "pending", error_code: "provider_unavailable" });
  } finally { await close(); }
}, 20000);
