import { randomUUID } from "node:crypto";

import { ZodError } from "zod";

import {
  articleLocaleSchema,
  parseArticleSlug,
} from "@/modules/editorial/articles/article-contract";
import { queryPublishedDetail } from "@/modules/editorial/articles/article-service";
import { HygraphRequestError } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";
import { limitAnonymousRequest } from "@/shared/security/anonymous-rate-limit";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const requestId = randomUUID();
  let slug;

  try {
    const limited = await limitAnonymousRequest(request, "editorial");
    if (limited) return limited;
    const locale = articleLocaleSchema.parse(new URL(request.url).searchParams.get("locale") ?? "es");
    slug = parseArticleSlug((await context.params).slug);
    const article = await queryPublishedDetail(locale, slug);

    if (!article) {
      return Response.json(
        { error: "article_not_found", requestId },
        { status: 404, headers: { "x-request-id": requestId } },
      );
    }

    return Response.json(article, {
      headers: { "cache-control": "public, max-age=60", "x-request-id": requestId },
    });
  } catch (error) {
    if (!slug && error instanceof ZodError) {
      return Response.json(
        { error: "invalid_article_route", requestId },
        { status: 400, headers: { "x-request-id": requestId } },
      );
    }

    logger.error({
      requestId,
      operation: "editorial.articles.read",
      category: error instanceof HygraphRequestError ? error.category : "unexpected",
    });

    return Response.json(
      { error: "editorial_service_unavailable", requestId },
      { status: 503, headers: { "cache-control": "no-store", "x-request-id": requestId } },
    );
  }
}
