import { afterEach, expect, it, vi } from "vitest";
import { sendStudioCommand, studioErrorMessage } from "./client";
import type { StudioCommand } from "./contracts";

const command = { action: "importMarkdown", id: "edition-123", revision: "2026-12-04T12:00:00Z",
  operationId: "da1ab15d-3fac-47ce-878e-d4bf6067971e", markdown: "# Test\n\nContenido" } satisfies StudioCommand;

afterEach(() => vi.unstubAllGlobals());

it("preserves the import command and accepts a server-confirmed revision", async () => {
  const revision = "2026-12-04T12:02:00Z";
  const fetch = vi.fn().mockResolvedValue(Response.json({ revision }));
  vi.stubGlobal("fetch", fetch);
  expect(await sendStudioCommand(command)).toMatchObject({ revision });
  expect(fetch).toHaveBeenCalledWith("/api/studio", expect.objectContaining({ method: "POST", body: JSON.stringify(command) }));
});

it("preserves typed conflicts and rejects malformed success receipts", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ error: "revision_conflict" }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ revision: 123 }));
  vi.stubGlobal("fetch", fetch);
  await expect(sendStudioCommand(command).catch(studioErrorMessage)).resolves.toContain("Hay una versión más reciente");
  await expect(sendStudioCommand(command)).rejects.toThrow("missing_result");
});
