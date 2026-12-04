import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/contracts";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";
import { studioId, StudioError } from "@/modules/studio/contracts";
import { assertStudioRevision } from "@/modules/studio/import-operation";
import { cancelPublication, savePublicationSchedule } from "@/modules/studio/publication-schedule";
import { studioRepository } from "@/modules/studio/service";
import { postgres, transaction } from "@/shared/db/postgres";

const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("schedule"), id: studioId, locale: z.enum(["es", "en"]), slug: z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    revision: z.iso.datetime({ offset: true }), at: z.iso.datetime({ offset: true }) }),
  z.strictObject({ action: z.literal("cancel"), id: studioId }),
]);

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const owner = await requireOwner();
    const parsed = command.safeParse(await readCommunityJson(request, 3000));
    if (!parsed.success) return reply({ error: "invalid_input" }, 400);
    const input = parsed.data;
    await transaction(postgres(), async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(192334, hashtext($1))", [input.id]);
      if (input.action === "cancel") return cancelPublication(client, input.id);
      await assertStudioRevision(client, input.id, input.revision);
      const draft = await studioRepository(true).get(input.id);
      if (!draft) throw new StudioError(404, "draft_missing");
      await savePublicationSchedule(client, draft, { ...input, owner });
    });
    revalidatePath("/admin/calendario");
    return reply({ saved: true });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthenticationRequiredError) return reply({ error: "sign_in_required" }, 401);
    if (error instanceof OwnerAccessRequiredError) return reply({ error: "owner_required" }, 403);
    if (error instanceof StudioError || error instanceof CommunityError) return reply({ error: error.code }, error.status);
    return reply({ error: "schedule_unavailable" }, 503);
  }
}
