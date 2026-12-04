import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { revalidateEditorialPublicPages } from "@/modules/editorial/revalidate";
import { announceSeriesPublication } from "@/modules/editorial/series-notifications";
import { cancelPublication } from "@/modules/studio/publication-schedule";
import { after } from "next/server";

import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/repository";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";
import { StudioError, studioCommand } from "@/modules/studio/contracts";
import { assertStudioRevision, claimImport, finishImport, recordStudioRevision, releaseRejectedImport } from "@/modules/studio/import-operation";
import { isEditorialRevisionCurrent, waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { queryPublishedDetail } from "@/modules/editorial/articles/article-service";
import { studioRepository } from "@/modules/studio/service";
import { postgres, transaction } from "@/shared/db/postgres";
import { logger } from "@/shared/observability/logger";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";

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
  const requestId = randomUUID();
  const start = performance.now();
  let operation = "studio.mutation";
  let editionId: string | undefined;
  let operationId: string | undefined;
  function record(result: string, providerFailure?: string) {
    logger[result === "success" || result === "replayed" ? "info" : "warn"]({
      requestId, operation, editionId, operationId, result, providerFailure, durationMs: Math.round(performance.now() - start),
    });
  }
  try {
    assertSameOrigin(request);
    await requireOwner();
    const parsed = studioCommand.safeParse(await readCommunityJson(request, 1_500_000));
    if (!parsed.success) return respond({ error: "invalid_input" }, 400);
    const command = parsed.data;
    operation = `studio.${command.action}`;
    const repo = studioRepository(true);
    if (command.action === "create") {
      const id = await repo.create(command);
      editionId = id;
      record("success");
      return respond({ id }, 201);
    }
    editionId = command.id;
    const db = process.env.DATABASE_URL?.trim() ? postgres() : undefined;
    const importing = command.action === "importMarkdown";
    if (importing) {
      operationId = command.operationId;
      if (!db) throw new StudioError(503, "import_storage_unavailable");
      const prior = await claimImport(db, command);
      if (prior) {
        record("replayed");
        return respond({ revision: prior });
      }
    }
    const revision = db
      ? await transaction(db, async (client) => {
        // Nested Hygraph updates cannot use a revision filter. Serialize Studio writes for the same edition.
        await client.query("SELECT pg_advisory_xact_lock(192334, hashtext($1))", [command.id]);
        if (command.action !== "unpublish") await assertStudioRevision(client, command.id, command.revision, operationId);
        if (command.action === "publish" || command.action === "delete" || command.action === "unpublish") await cancelPublication(client, command.id);
        const revision = await repo.mutate(command);
        if (operationId) await finishImport(client, operationId, revision);
        if (command.action !== "publish" && command.action !== "unpublish" && command.action !== "delete") {
          await recordStudioRevision(client, command.id, revision);
        }
        return revision;
      }).catch(async (error) => {
        if (operationId) await releaseRejectedImport(db, operationId, error);
        throw error;
      })
      : await repo.mutate(command);
    if (command.action === "publish" || command.action === "unpublish" || command.action === "delete") {
      revalidateEditorialPublicPages();
      revalidatePath("/admin/editorial");
      revalidatePath("/admin/calendario");
      revalidatePath(`/${command.locale}/articulos/${command.slug}`);
      const expectedVisible = command.action === "publish";
      after(async () => {
        const checkStarted = performance.now();
        let result: string;
        try {
          const article = await queryPublishedDetail(command.locale, command.slug);
          const confirmed = expectedVisible ? article && isEditorialRevisionCurrent(article.updatedAt, revision) : !article;
          result = confirmed ? "confirmed" : "visibility_mismatch";
          if (confirmed && expectedVisible) await announceSeriesPublication(command.id);
        } catch (error) {
          unstable_rethrow(error);
          result = error instanceof HygraphRequestError ? error.category : "unavailable";
        }
        logger[result === "confirmed" ? "info" : "warn"]({
          requestId, operation: "studio.public_visibility", editionId: command.id, result, expectedVisible,
          durationMs: Math.round(performance.now() - checkStarted),
        });
      });
    }
    let savedSections;
    if (command.action === "save" && command.sections?.length) {
      // Hygraph's write receipt can arrive before its read cache has invalidated.
      const current = await waitForEditorialRevision(() => repo.get(command.id, true), revision).catch((error) => {
        unstable_rethrow(error);
      });
      if (current?.updatedAt === revision) {
        savedSections = current.bodyBlocks.filter((block) => block.__typename === "TextSection")
          .map(({ id, __typename, anchorId, heading, headingLevel }) => ({ id, __typename, anchorId, heading, headingLevel }));
      }
    }
    record("success");
    return respond(command.action === "delete" ? { deleted: true } : { revision, ...(savedSections && { savedSections }) });
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthenticationRequiredError) return respond({ error: "sign_in_required" }, 401);
    if (error instanceof OwnerAccessRequiredError) return respond({ error: "owner_required" }, 403);
    if (error instanceof StudioError || error instanceof CommunityError) {
      record(error.code, error.cause instanceof HygraphRequestError ? error.cause.category : undefined);
      return respond({ error: error.code }, error.status);
    }
    record(error instanceof HygraphRequestError ? error.category : error instanceof Error ? error.name : "unknown");
    if (error instanceof Error && "code" in error && error.code === "42P01") {
      return respond({ error: "import_storage_unavailable", requestId }, 503);
    }
    if (error instanceof HygraphRequestError) {
      if (error.category === "permission") return respond({ error: "hygraph_permission", requestId }, 403);
      if (error.category === "request_limit") return respond({ error: "hygraph_request_limit", requestId }, 413);
      if (error.category === "schema" || error.category === "validation") return respond({ error: `hygraph_${error.category}`, requestId }, 422);
      if (error.category === "timeout") return respond({ error: "hygraph_timeout", requestId }, 503);
    }
    return respond({ error: "hygraph_rejected", requestId }, 503);
  }
}
