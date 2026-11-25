import "server-only";

import { readServerEnv } from "@/shared/config/env";

type GraphqlEnvelope<T> = {
  data?: T;
  errors?: Array<{ message?: string }>;
};

export class HygraphRequestError extends Error {
  constructor(
    message: string,
    readonly category: "configuration" | "network" | "graphql" | "response",
  ) {
    super(message);
    this.name = "HygraphRequestError";
  }
}

export async function executeHygraphQuery<T>(
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const env = readServerEnv();
  if (!env.HYGRAPH_CONTENT_API_URL) {
    throw new HygraphRequestError("Hygraph content endpoint is not configured", "configuration");
  }

  const headers = new Headers({ "content-type": "application/json" });
  if (env.HYGRAPH_CONTENT_API_TOKEN) {
    headers.set("authorization", `Bearer ${env.HYGRAPH_CONTENT_API_TOKEN}`);
  }

  let response: Response;
  try {
    response = await fetch(env.HYGRAPH_CONTENT_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
  } catch {
    throw new HygraphRequestError("Hygraph could not be reached", "network");
  }

  if (!response.ok) {
    throw new HygraphRequestError(`Hygraph returned HTTP ${response.status}`, "network");
  }

  const envelope = (await response.json()) as GraphqlEnvelope<T>;
  if (envelope.errors?.length) {
    throw new HygraphRequestError("Hygraph rejected the editorial query", "graphql");
  }
  if (!envelope.data) {
    throw new HygraphRequestError("Hygraph returned an empty response", "response");
  }

  return envelope.data;
}
