import { randomUUID } from "node:crypto";

import { ZodError } from "zod";

import {
  articleLocaleSchema,
  parseArticleSlug,
} from "@/modules/editorial/articles/article-contract";
import { getPublishedArticle } from "@/modules/editorial/articles/article-repository";
import { executeHygraphQuery, HygraphRequestError } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const requestId = randomUUID();

  try {
    const locale = articleLocaleSchema.parse(new URL(request.url).searchParams.get("locale") ?? "es");
    const slug = parseArticleSlug((await context.params).slug);
    const article = await getPublishedArticle(locale, slug, executeHygraphQuery);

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
    if (error instanceof ZodError) {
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
