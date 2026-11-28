import { SignIn, SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AccountAuthorization } from "./account-authorization";
import { localRedirect, PRIVACY_COOKIE } from "@/modules/privacy/contracts";
import { privacyRepository, validPrivacyToken } from "@/modules/privacy/repository";

export async function JournalAuth({ mode, destination }: { mode: "sign-in" | "sign-up"; destination?: string | string[] }) {
  const next = localRedirect(destination);
  const locale = next.startsWith("/en/") || next === "/en" ? "en" : "es";
  const { userId } = await auth();
  const token = validPrivacyToken((await cookies()).get(PRIVACY_COOKIE)?.value);
  let accepted = false;
  try {
    accepted = userId ? await privacyRepository().account(userId, token) : Boolean(token && await privacyRepository().pendingAccount(token));
  } catch { /* A failed lookup leaves the authorization screen visible. */ }
  if (userId && accepted) redirect(next);
  const query = new URLSearchParams({ redirect_url: next }).toString();
  return <main className="auth-page">
    {!accepted ? <AccountAuthorization locale={locale} destination={next} authenticated={Boolean(userId)} /> : mode === "sign-up" ?
      <SignUp routing="path" path="/sign-up" signInUrl={`/sign-in?${query}`} forceRedirectUrl={next} /> :
      <SignIn routing="path" path="/sign-in" signUpUrl={`/sign-up?${query}`} forceRedirectUrl={next} />}
  </main>;
}
