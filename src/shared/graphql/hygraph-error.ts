type HygraphCategory = "configuration" | "network" | "graphql" | "response" | "permission" | "request_limit" | "rate_limit" | "schema" | "validation" | "timeout";

export class HygraphRequestError extends Error {
  constructor(message: string, readonly category: HygraphCategory) {
    super(message);
    this.name = "HygraphRequestError";
  }
}

export function hygraphFailure(status: number, messages: string[] = []): HygraphCategory {
  const reasons = messages.join("\n");
  if (status === 429) return "rate_limit";
  if (status >= 500) return "network";
  if (status === 401 || status === 403 || /insufficient permissions|permission denied|not authorized|authorization failed|access denied|not allowed to/i.test(reasons)) return "permission";
  if (status === 413 || /payload exceeds|request size limit/i.test(reasons)) return "request_limit";
  if (/unknown (field|type|argument)|cannot query field|required (field|argument).*not provided/i.test(reasons)) return "schema";
  if (/invalid (value|input|rich text)|validation failed|constraint violation/i.test(reasons)) return "validation";
  return reasons ? "graphql" : "network";
}
