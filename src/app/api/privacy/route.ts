import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { assertSameOrigin, readCommunityJson } from "@/modules/community/http";
import { CommunityError } from "@/modules/community/contracts";
import { COOKIE_MAX_AGE, FUNCTIONAL_COOKIE, LEGAL_VERSION, PRIVACY_COOKIE, privacyCommand } from "@/modules/privacy/contracts";
import { newPrivacyToken, privacyRepository, validPrivacyToken } from "@/modules/privacy/repository";
import { limitAnonymousRequest } from "@/shared/security/anonymous-rate-limit";
import { logger } from "@/shared/observability/logger";

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

function privacyFailure(requestId: string, operation: string, error: unknown) {
  let reason = "unexpected";
  if (error instanceof Error) {
    if (error.message === "postgres_not_configured") reason = "postgres_not_configured";
    else if ("code" in error && typeof error.code === "string" && /^[A-Z0-9_]{4,24}$/.test(error.code)) reason = error.code;
  }
  logger.warn({ requestId, operation, reason });
}

function cookieOptions(request: Request) {
  return { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax" as const, path: "/" };
}

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const store = await cookies();
    const token = validPrivacyToken(store.get(PRIVACY_COOKIE)?.value);
    const decision = token ? await privacyRepository().cookies(token) : null;
    const result = response({ decision });
    if (decision === "functional" && store.get(FUNCTIONAL_COOKIE)?.value !== LEGAL_VERSION) {
      result.cookies.set(FUNCTIONAL_COOKIE, LEGAL_VERSION, { ...cookieOptions(request), maxAge: COOKIE_MAX_AGE });
    } else if (decision !== "functional" && store.has(FUNCTIONAL_COOKIE)) {
      result.cookies.set(FUNCTIONAL_COOKIE, "", { ...cookieOptions(request), maxAge: 0 });
    }
    return result;
  } catch (error) {
    unstable_rethrow(error);
    privacyFailure(requestId, "privacy.read", error);
    return response({ error: "privacy_unavailable", requestId }, 503);
  }
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  let operation = "privacy.request";
  try {
    assertSameOrigin(request);
    const limited = await limitAnonymousRequest(request, "privacy");
    if (limited) return limited;
    const parsed = privacyCommand.safeParse(await readCommunityJson(request, 4000));
    if (!parsed.success) return response({ error: "invalid_input" }, 400);
    operation = "privacy.session";
    const userId = await auth().then((session) => session.userId).catch((error: unknown) => {
      unstable_rethrow(error);
      if (parsed.data.scope === "account") throw error;
      privacyFailure(requestId, "privacy.cookies.session_unavailable", error);
      return null;
    });
    operation = "privacy.write";
    const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value) ?? newPrivacyToken();
    await privacyRepository().record(token, userId, parsed.data);
    const result = response({ saved: true });
    const options = cookieOptions(request);
    result.cookies.set(PRIVACY_COOKIE, token, { ...options, maxAge: COOKIE_MAX_AGE });
    if (parsed.data.scope === "cookies") {
      const functional = parsed.data.decision === "functional";
      result.cookies.set(FUNCTIONAL_COOKIE, functional ? LEGAL_VERSION : "", { ...options, maxAge: functional ? COOKIE_MAX_AGE : 0 });
    }
    return result;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CommunityError) return response({ error: error.code }, error.status);
    privacyFailure(requestId, operation, error);
    return response({ error: "privacy_unavailable", requestId }, 503);
  }
}
