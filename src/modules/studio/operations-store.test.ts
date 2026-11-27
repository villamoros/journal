import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createStudioOperations } from "./operations-store";
import { hasTestPostgres, testPostgres } from "@/shared/db/test-postgres";

vi.mock("server-only", () => ({}));

let fixture: Awaited<ReturnType<typeof testPostgres>>;
let store: ReturnType<typeof createStudioOperations>;
beforeAll(async () => {
  if (hasTestPostgres) {
    fixture = await testPostgres();
    store = createStudioOperations(fixture.db);
  }
});
afterAll(async () => { await fixture?.close(); });

it.skipIf(!hasTestPostgres)("keeps one bilingual draft on retry and prevents a stale edit from overwriting it", async () => {
  const draft = { id: "draft", revision: 0, title: "Edición", subjectEs: "Hola", subjectEn: "Hello", bodyEs: "Texto", bodyEn: "Text" };
  expect(await store.saveNewsletterDraft(draft)).toBe(draft.id);
  expect(await store.saveNewsletterDraft(draft)).toBe(draft.id);
  expect((await store.newsletterDrafts(draft.id)).recent).toHaveLength(1);
  expect((await store.newsletterDrafts(draft.id)).selected).toEqual({ ...draft, revision: 1 });
  expect(await store.saveNewsletterDraft({ ...draft, revision: 1, title: "Actualizada" })).toBe(draft.id);
  expect(await store.saveNewsletterDraft({ ...draft, revision: 1, title: "Obsoleta" })).toBeNull();
  expect((await store.newsletterDrafts(draft.id)).selected?.title).toBe("Actualizada");
});

it.skipIf(!hasTestPostgres)("keeps plans idempotent, bounds them by the month and removes by ID", async () => {
  const plan = { id: "plan", day: "2026-11-30", title: "Revisión", language: "es" } as const;
  await store.createEditorialPlan(plan);
  await store.createEditorialPlan(plan);
  await store.createEditorialPlan({ ...plan, id: "next", day: "2026-12-01" });
  expect(await store.editorialPlans("2026-11-01", "2026-12-01")).toEqual([plan]);
  await store.removeEditorialPlan(plan.id);
  expect(await store.editorialPlans("2026-11-01", "2026-12-01")).toEqual([]);
});
