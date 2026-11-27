import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { studioDay, studioMonth } from "./dates";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  requireOwner: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(path); }),
  revalidatePath: vi.fn(), createEditorialPlan: vi.fn(), removeEditorialPlan: vi.fn(), saveNewsletterDraft: vi.fn(),
}));
vi.mock("@/modules/identity/auth/owner", () => ({ requireOwner: mocks.requireOwner }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./operations-store", () => ({
  createEditorialPlan: mocks.createEditorialPlan, removeEditorialPlan: mocks.removeEditorialPlan, saveNewsletterDraft: mocks.saveNewsletterDraft,
}));

import { saveCalendarPlan, saveNewsletter } from "./operations-actions";

const id = "bdf0023b-ca06-44e4-9bbe-d29c23d95d63";
function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("Studio calendar", () => {
  it("assigns UTC publications to the Bogotá day and starts the calendar on Monday", () => {
    const boundary = Date.parse("2026-11-01T04:59:59Z");
    expect(studioDay(boundary)).toBe("2026-10-31");
    expect(studioDay(boundary + 1000)).toBe("2026-11-01");
    const calendar = studioMonth("2026-11", boundary);
    expect(calendar.cells[0]).toBe("2026-10-26");
    expect(calendar.cells.at(-1)).toBe("2026-12-06");
    expect(studioMonth("2026-13", boundary).month).toBe("2026-10");
  });
});

describe("Studio operations authorization", () => {
  beforeAll(() => {
    mocks.requireOwner.mockResolvedValue("owner");
  });
  afterAll(() => vi.clearAllMocks());

  it("checks owner access before sending a calendar or newsletter write to storage", async () => {
    mocks.requireOwner.mockRejectedValueOnce(new Error("forbidden")).mockRejectedValueOnce(new Error("forbidden"));
    await expect(saveCalendarPlan("", form({ id, title: "Plan editorial", day: "2026-11-28", language: "es" }))).rejects.toThrow("forbidden");
    await expect(saveNewsletter("", form({ id, title: "Primera edición", revision: "0", subjectEs: "", subjectEn: "", bodyEs: "", bodyEn: "" }))).rejects.toThrow("forbidden");
    expect(mocks.createEditorialPlan).not.toHaveBeenCalled();
    expect(mocks.saveNewsletterDraft).not.toHaveBeenCalled();
  });

  it("rejects invalid dates and retains the selected month on a successful plan", async () => {
    await expect(saveCalendarPlan("", form({ id, title: "Plan editorial", day: "2026-11-31", language: "es" }))).resolves.toContain("fecha");
    expect(mocks.createEditorialPlan).not.toHaveBeenCalled();
    await expect(saveCalendarPlan("", form({ id, title: "Plan editorial", day: "2026-12-01", language: "es" }))).rejects.toThrow("/admin/calendario?month=2026-12");
    expect(mocks.createEditorialPlan).toHaveBeenCalledWith({ id, title: "Plan editorial", day: "2026-12-01", language: "es" });
  });
});
