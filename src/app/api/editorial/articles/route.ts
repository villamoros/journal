import { randomUUID } from "node:crypto";

import { ZodError } from "zod";

import { parseArticleListQuery } from "@/modules/editorial/articles/article-contract";
import { queryPublishedFeed } from "@/modules/editorial/articles/article-service";
import { HygraphRequestError } from "@/shared/graphql/hygraph";
import { logger } from "@/shared/observability/logger";
import { limitAnonymousRequest } from "@/shared/security/anonymous-rate-limit";

export async function GET(request: Request): Promise<Response> {
  const requestId = randomUUID();
  let input;

  try {
    const limited = await limitAnonymousRequest(request, "editorial");
    if (limited) return limited;
    input = parseArticleListQuery(new URL(request.url).searchParams);
    const result = await queryPublishedFeed(input);

    return Response.json(result, {
      headers: { "cache-control": "public, max-age=60", "x-request-id": requestId },
    });
  } catch (error) {
    if (!input && error instanceof ZodError) {
      return Response.json(
        { error: "invalid_query", requestId },
        { status: 400, headers: { "x-request-id": requestId } },
      );
    }

    logger.error({
      requestId,
      operation: "editorial.articles.list",
      category: error instanceof HygraphRequestError ? error.category : "unexpected",
    });

    return Response.json(
      { error: "editorial_service_unavailable", requestId },
      { status: 503, headers: { "cache-control": "no-store", "x-request-id": requestId } },
    );
  }
}
