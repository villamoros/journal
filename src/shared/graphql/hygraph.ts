import "server-only";

import { unstable_rethrow } from "next/navigation";
import { readServerEnv } from "@/shared/config/env";
import { HygraphRequestError, hygraphFailure } from "./hygraph-error";
export { HygraphRequestError } from "./hygraph-error";
export const publicHygraphCacheTag = "hygraph-public";

type GraphqlEnvelope<T> = {
  data?: T;
  errors?: Array<{ message?: string }>;
};

export async function executeHygraphQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  options?: { revalidate?: number; preview?: boolean; studio?: boolean },
): Promise<T> {
  const env = readServerEnv();
  if (!env.HYGRAPH_CONTENT_API_URL) {
    throw new HygraphRequestError("Hygraph content endpoint is not configured", "configuration");
  }
  if (options?.preview && !env.HYGRAPH_PREVIEW_API_TOKEN) {
    throw new HygraphRequestError("Hygraph draft access is not configured", "configuration");
  }
  if (options?.studio && !env.HYGRAPH_STUDIO_API_TOKEN) {
    throw new HygraphRequestError("Hygraph Studio access is not configured", "configuration");
  }

  const headers = new Headers({ "content-type": "application/json" });
  const token = options?.studio ? env.HYGRAPH_STUDIO_API_TOKEN
    : options?.preview ? env.HYGRAPH_PREVIEW_API_TOKEN : env.HYGRAPH_CONTENT_API_TOKEN;
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(env.HYGRAPH_CONTENT_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
      ...(options?.revalidate && !options.preview && !options.studio
        ? { next: { revalidate: options.revalidate, tags: [publicHygraphCacheTag] } } : { cache: "no-store" }),
      signal: AbortSignal.timeout(options?.studio && /^\s*mutation\b/.test(query) ? 20_000 : 8_000),
    });
  } catch (error) {
    unstable_rethrow(error);
    throw new HygraphRequestError("Hygraph could not be reached", error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network");
  }

  if (!response.ok) {
    const envelope = await response.json().catch(() => null) as GraphqlEnvelope<T> | null;
    const messages = Array.isArray(envelope?.errors)
      ? envelope.errors.flatMap((error) => typeof error?.message === "string" ? [error.message] : []) : [];
    throw new HygraphRequestError(`Hygraph returned HTTP ${response.status}`,
      envelope?.data ? "response" : hygraphFailure(response.status, messages));
  }

  const envelope = (await response.json()) as GraphqlEnvelope<T>;
  if (envelope.errors?.length) {
    throw new HygraphRequestError("Hygraph rejected the editorial query",
      envelope.data ? "response" : hygraphFailure(response.status, envelope.errors.map(({ message }) => message ?? "")));
  }
  if (!envelope.data) {
    throw new HygraphRequestError("Hygraph returned an empty response", "response");
  }

  return envelope.data;
}
