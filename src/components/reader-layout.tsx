import { auth } from "@clerk/nextjs/server";
import { isOwner } from "@/modules/identity/auth/owner-policy";

import { AccountSidebar } from "./account-sidebar";
import { HomeHeader } from "./home-header";

export async function ReaderLayout({ locale, children }: { locale: "es" | "en"; children: React.ReactNode }) {
  const session = await auth();
  if (!session.userId) return session.redirectToSignIn();

  return <>
    <HomeHeader />
    <main className="account-page reader-account-page" lang={locale}>
      <div className="account-layout page-shell">
        <AccountSidebar locale={locale} studio={isOwner(session.userId, process.env.OWNER_CLERK_USER_ID ?? "")} />
        {children}
      </div>
    </main>
  </>;
}
