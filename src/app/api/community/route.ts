import { randomUUID } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";

import { communityCommand, communityQuery } from "@/modules/community/contracts";
import { communityRepository } from "@/modules/community/database";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/repository";
import { loadEditorialDetail } from "@/modules/editorial/articles/article-service";
import { isOwner } from "@/modules/identity/auth/owner-policy";
import { accountPrivacyAuthorized } from "@/modules/privacy/session";
import { logger } from "@/shared/observability/logger";
import { limitAnonymousRequest } from "@/shared/security/anonymous-rate-limit";

export const runtime = "nodejs";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "private, no-store", ...(status === 429 ? { "retry-after": "60" } : {}) } });
}

function errorResponse(error: unknown) {
  unstable_rethrow(error);
  if (error instanceof CommunityError) return reply({ error: error.code }, error.status);
  const requestId = randomUUID();
  logger.error({ requestId, operation: "community.request", reason: error instanceof Error ? error.name : "unknown" });
  return reply({ error: "community_unavailable", requestId }, 503);
}

async function getPublishedArticle(locale: "es" | "en", slug: string) {
  const result = await loadEditorialDetail(locale, slug);
  if (result.status === "unavailable") throw new CommunityError(503, "editorial_unavailable");
  if (result.status === "missing") throw new CommunityError(404, "article_missing");
  return result.article;
}

export async function GET(request: Request) {
  try {
    const values = Object.fromEntries(new URL(request.url).searchParams);
    const result = communityQuery.safeParse({ view: "feed", ...values });
    if (!result.success) return reply({ error: "invalid_query" }, 400);
    const query = result.data;
    const { userId } = await auth();
    if (query.view === "moderation" || query.view === "mine") {
      if (!userId) return reply({ error: "sign_in_required" }, 401);
      if (query.view === "moderation") {
        if (!isOwner(userId, process.env.OWNER_CLERK_USER_ID ?? "")) return reply({ error: "owner_required" }, 403);
        return reply(await communityRepository().moderationQueue({ id: userId, name: "", owner: true }, query.page));
      }
      if (!await accountPrivacyAuthorized(userId)) return reply({ error: "privacy_authorization_required" }, 428);
    }
    if (!userId) {
      const limited = await limitAnonymousRequest(request, "community");
      if (limited) return limited;
    }
    const repository = communityRepository();
    const article = query.view === "article" ? await getPublishedArticle(query.locale, query.slug) : undefined;
    const entries = await repository.list(query, userId, article?.editionId);
    if ("thread" in entries && entries.thread?.kind === "comment" && entries.thread.articleSlug) {
      await getPublishedArticle(entries.thread.locale, entries.thread.articleSlug);
    }
    return reply(entries);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const { userId } = await auth();
    if (!userId) return reply({ error: "sign_in_required" }, 401);
    if (!await accountPrivacyAuthorized(userId)) return reply({ error: "privacy_authorization_required" }, 428);
    const result = communityCommand.safeParse(await readCommunityJson(request));
    if (!result.success) return reply({ error: "invalid_body" }, 400);
    const command = result.data;
    const owner = isOwner(userId, process.env.OWNER_CLERK_USER_ID ?? "");
    if (command.action === "moderate" && !owner) return reply({ error: "owner_required" }, 403);
    const repository = communityRepository();
    const article = command.action === "comment" ? await getPublishedArticle(command.locale, command.slug) : undefined;
    if (command.action === "reply") {
      const discussion = await repository.list({ view: "thread", id: command.threadId, page: 1 }, userId);
      if ("thread" in discussion && discussion.thread?.kind === "comment" && discussion.thread.articleSlug) {
        await getPublishedArticle(discussion.thread.locale, discussion.thread.articleSlug);
      }
    }
    let name = "";
    if (command.action === "publish" || command.action === "comment" || command.action === "reply") {
      const user = await currentUser();
      if (user?.id !== userId) return reply({ error: "sign_in_required" }, 401);
      name = (user.username || user.fullName || "Journal reader").trim().slice(0, 100);
    }
    const id = await repository.mutate({ id: userId, name, owner }, command, article ? { id: article.editionId, title: article.title } : undefined);
    return reply({ id }, command.action === "publish" || command.action === "reply" || command.action === "comment" || command.action === "report" ? 201 : 200);
  } catch (error) {
    return errorResponse(error);
  }
}
