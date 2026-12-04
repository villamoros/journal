import { auth } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/contracts";
import { accountPrivacyAuthorized } from "@/modules/privacy/session";
import { followsSeries, listNotifications, readNotifications, setSeriesFollow } from "@/modules/reader/notifications";

const series = z.object({ locale: z.enum(["es", "en"]), seriesKey: z.string().min(1).max(160) });
const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("read"), id: z.uuid().optional() }),
  series.extend({ action: z.literal("follow"), follow: z.boolean() }).strict(),
]);

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

async function user() {
  const { userId } = await auth();
  if (!userId) throw new CommunityError(401, "sign_in_required");
  if (!await accountPrivacyAuthorized(userId)) throw new CommunityError(428, "privacy_authorization_required");
  return userId;
}

function failure(error: unknown) {
  unstable_rethrow(error);
  return error instanceof CommunityError ? reply({ error: error.code }, error.status) : reply({ error: "notifications_unavailable" }, 503);
}

export async function GET(request: Request) {
  try {
    const userId = await user();
    const params = new URL(request.url).searchParams;
    if (params.has("seriesKey")) {
      const parsed = series.safeParse(Object.fromEntries(params));
      if (!parsed.success) return reply({ error: "invalid_series" }, 400);
      return reply({ following: await followsSeries(userId, parsed.data.locale, parsed.data.seriesKey) });
    }
    return reply(await listNotifications(userId, params.get("view") === "inbox"));
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await user();
    const parsed = command.safeParse(await readCommunityJson(request, 2000));
    if (!parsed.success) return reply({ error: "invalid_command" }, 400);
    if (parsed.data.action === "read") await readNotifications(userId, parsed.data.id);
    else if (!await setSeriesFollow(userId, parsed.data.locale, parsed.data.seriesKey, parsed.data.follow)) {
      return reply({ error: "account_deleted" }, 403);
    }
    return reply({ saved: true });
  } catch (error) { return failure(error); }
}
