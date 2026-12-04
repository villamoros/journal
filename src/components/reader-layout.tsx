import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { isOwner } from "@/modules/identity/auth/owner-policy";
import { accountPrivacyAuthorized } from "@/modules/privacy/session";
import { readerRoutes } from "@/modules/reader/state";
import { accountAuthorizationHref } from "@/modules/privacy/contracts";

import { AccountSidebar } from "./account-sidebar";
import { HomeHeader } from "./home-header";

export async function ReaderLayout({ locale, children }: { locale: "es" | "en"; children: React.ReactNode }) {
  const session = await auth();
  if (!session.userId) return session.redirectToSignIn();
  const pathname = (await headers()).get("x-journal-pathname");
  const destination = Object.values(readerRoutes[locale]).find((route) => route === pathname) ?? readerRoutes[locale].library;
  const authorized = await accountPrivacyAuthorized(session.userId).catch((error: unknown) => {
    unstable_rethrow(error);
    return undefined;
  });
  if (authorized === false) redirect(accountAuthorizationHref(destination));
  if (authorized === undefined) {
    return <><HomeHeader /><main id="journal-main" tabIndex={-1} className="page-shell archive-empty" lang={locale}>
      <p role="alert">{locale === "es" ? "No se pudo comprobar el acceso a tu cuenta." : "We could not verify access to your account."}</p>
      <a className="button secondary" href={destination}>{locale === "es" ? "Reintentar" : "Try again"}</a>
    </main></>;
  }

  return <>
    <HomeHeader />
    <main id="journal-main" tabIndex={-1} className="account-page reader-account-page" lang={locale}>
      <div className="account-layout page-shell">
        <AccountSidebar locale={locale} studio={isOwner(session.userId, process.env.OWNER_CLERK_USER_ID ?? "")} />
        {children}
      </div>
    </main>
  </>;
}
