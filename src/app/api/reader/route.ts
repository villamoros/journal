import { auth } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/repository";
import { createReaderRepository } from "@/modules/reader/postgres";
import { readerCommand } from "@/modules/reader/state";
import { accountPrivacyAuthorized, functionalStorageAuthorized } from "@/modules/privacy/session";
import { postgres } from "@/shared/db/postgres";

export const runtime = "nodejs";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

async function requestUser(request: Request) {
  const { userId } = await auth();
  if (!userId) throw new CommunityError(401, "sign_in_required");
  if (request.headers.get("x-journal-reader") !== userId) throw new CommunityError(403, "reader_mismatch");
  if (!await accountPrivacyAuthorized(userId)) throw new CommunityError(428, "privacy_authorization_required");
  return userId;
}

function failure(error: unknown) {
  unstable_rethrow(error);
  if (error instanceof CommunityError) return reply({ error: error.code }, error.status);
  return reply({ error: "reader_unavailable" }, 503);
}

export async function GET(request: Request) {
  try {
    const userId = await requestUser(request);
    return reply(await createReaderRepository(postgres()).read(userId));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requestUser(request);
    const command = readerCommand.safeParse(await readCommunityJson(request, 1_000_000));
    if (!command.success) return reply({ error: "invalid_input" }, 400);
    if (command.data.action === "import" && !await functionalStorageAuthorized()) return reply({ error: "functional_storage_required" }, 403);
    return reply(await createReaderRepository(postgres()).update(userId, command.data));
  } catch (error) {
    return failure(error);
  }
}
