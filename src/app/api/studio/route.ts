import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";

import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/repository";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";
import { StudioError, studioCommand } from "@/modules/studio/contracts";
import { waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { studioRepository } from "@/modules/studio/service";
import { postgres, transaction } from "@/shared/db/postgres";
import { logger } from "@/shared/observability/logger";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
}

export async function GET(request: Request) {
  try {
    await requireOwner();
    const search = new URL(request.url).searchParams.get("images");
    if (search === null || search.length > 120) return respond({ error: "invalid_input" }, 400);
    return respond({ images: await studioRepository(true).images(search.trim()) });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthenticationRequiredError) return respond({ error: "sign_in_required" }, 401);
    if (error instanceof OwnerAccessRequiredError) return respond({ error: "owner_required" }, 403);
    return respond({ error: "hygraph_rejected" }, 503);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireOwner();
    const parsed = studioCommand.safeParse(await readCommunityJson(request, 1_500_000));
    if (!parsed.success) return respond({ error: "invalid_input" }, 400);
    const command = parsed.data;
    const repo = studioRepository(true);
    if (command.action === "create") {
      const id = await repo.create(command);
      logger.info({ requestId: randomUUID(), operation: "studio.create", actor, id });
      return respond({ id }, 201);
    }
    const revision = process.env.DATABASE_URL?.trim()
      ? await transaction(postgres(), async (client) => {
        // Nested Hygraph updates cannot use a revision filter. Serialize Studio writes for the same edition.
        await client.query("SELECT pg_advisory_xact_lock(192334, hashtext($1))", [command.id]);
        return repo.mutate(command);
      })
      : await repo.mutate(command);
    if (command.action === "publish" || command.action === "unpublish" || command.action === "delete") {
      for (const locale of ["es", "en"]) {
        for (const path of ["", "/articulos", "/series", "/disciplinas", "/rss.xml"]) revalidatePath(`/${locale}${path}`);
      }
      for (const path of ["/", "/admin/editorial", `/${command.locale}/articulos/${command.slug}`, "/sitemap.xml"]) revalidatePath(path);
    }
    if (command.action === "insertBlock" || (command.action === "save" && command.sections?.length)) {
      // Hygraph's write receipt can arrive before its read cache has invalidated.
      await waitForEditorialRevision(() => repo.get(command.id, true), revision).catch((error) => {
        unstable_rethrow(error);
      });
    }
    logger.info({ requestId: randomUUID(), operation: `studio.${command.action}`, actor, id: command.id });
    return respond(command.action === "delete" ? { deleted: true } : { revision });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthenticationRequiredError) return respond({ error: "sign_in_required" }, 401);
    if (error instanceof OwnerAccessRequiredError) return respond({ error: "owner_required" }, 403);
    if (error instanceof StudioError || error instanceof CommunityError) return respond({ error: error.code }, error.status);
    const requestId = randomUUID();
    logger.error({ requestId, operation: "studio.mutation", reason: error instanceof Error ? error.name : "unknown" });
    return respond({ error: "hygraph_rejected", requestId }, 503);
  }
}
