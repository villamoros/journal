import "server-only";

import { cookies } from "next/headers";
import { PRIVACY_COOKIE } from "./contracts";
import { privacyRepository, validPrivacyToken } from "./repository";

export async function accountPrivacyAuthorized(userId: string) {
  const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value);
  return privacyRepository().account(userId, token);
}

export async function functionalStorageAuthorized() {
  const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value);
  return Boolean(token && await privacyRepository().cookies(token) === "functional");
}
