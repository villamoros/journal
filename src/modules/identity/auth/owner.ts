import "server-only";

import { auth } from "@clerk/nextjs/server";

import { isOwner } from "@/modules/identity/auth/owner-policy";
import { readServerEnv } from "@/shared/config/env";

export class AuthenticationRequiredError extends Error {
  readonly status = 401;
}

export class OwnerAccessRequiredError extends Error {
  readonly status = 403;
}

export async function requireOwner(): Promise<string> {
  const { userId } = await auth();
  if (!userId) {
    throw new AuthenticationRequiredError("Authentication is required");
  }

  const ownerUserId = readServerEnv().OWNER_CLERK_USER_ID;
  if (!ownerUserId || !isOwner(userId, ownerUserId)) {
    throw new OwnerAccessRequiredError("Owner access is required");
  }

  return userId;
}
