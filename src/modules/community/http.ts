import { CommunityError } from "./contracts";

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) throw new CommunityError(403, "invalid_origin");
}

export async function readCommunityJson(request: Request, maxRequestBytes = 20_000): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    throw new CommunityError(415, "unsupported_body");
  }
  if (!request.body) throw new CommunityError(400, "invalid_body");
  if (Number(request.headers.get("content-length")) > maxRequestBytes) throw new CommunityError(413, "body_too_large");
  const reader = request.body.getReader();
  const chunks = new Uint8Array(maxRequestBytes);
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (bytes + value.length > maxRequestBytes) {
        await reader.cancel();
        throw new CommunityError(413, "body_too_large");
      }
      chunks.set(value, bytes);
      bytes += value.length;
    }
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(chunks.subarray(0, bytes)));
    } catch {
      throw new CommunityError(400, "invalid_body");
    }
  } finally {
    reader.releaseLock();
  }
}
