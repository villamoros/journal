import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/contracts";
import { COOKIE_MAX_AGE, PRIVACY_COOKIE, privacyCommand } from "@/modules/privacy/contracts";
import { newPrivacyToken, privacyRepository, validPrivacyToken } from "@/modules/privacy/repository";

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

export async function GET() {
  try {
    const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value);
    return response({ decision: token ? await privacyRepository().cookies(token) : null });
  } catch (error) {
    unstable_rethrow(error);
    return response({ error: "privacy_unavailable" }, 503);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = privacyCommand.safeParse(await readCommunityJson(request, 4000));
    if (!parsed.success) return response({ error: "invalid_input" }, 400);
    const { userId } = await auth();
    const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value) ?? newPrivacyToken();
    await privacyRepository().record(token, userId, parsed.data);
    const result = response({ saved: true });
    const host = new URL(request.url);
    result.cookies.set(PRIVACY_COOKIE, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production" && host.hostname !== "localhost" && host.hostname !== "127.0.0.1",
      sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE,
    });
    return result;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CommunityError) return response({ error: error.code }, error.status);
    return response({ error: "privacy_unavailable" }, 503);
  }
}
