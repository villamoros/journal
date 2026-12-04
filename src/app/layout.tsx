import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { cookies, headers } from "next/headers";
import { journalSiteUrl } from "@/shared/config/site-url";
import { FUNCTIONAL_COOKIE, LEGAL_VERSION, PRIVACY_COOKIE } from "@/modules/privacy/contracts";
import { initialThemeScript } from "@/modules/privacy/theme-bootstrap";

import { ThemeProvider } from "@/components/theme-provider";
import { PrivacyProvider } from "@/components/privacy-provider";
import { JournalSkipLink } from "@/components/journal-skip-link";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: journalSiteUrl(),
  title: "Villamoros Journal — Ideas, sistemas y tecnología",
  description:
    "Ensayos y experiencias sobre ingeniería de software, arquitectura de sistemas, inteligencia artificial y pensamiento tecnológico.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  const locale = requestHeaders.get("x-journal-locale") === "en" ? "en" : "es";
  const storageAllowed = cookieStore.has(PRIVACY_COOKIE) && cookieStore.get(FUNCTIONAL_COOKIE)?.value === LEGAL_VERSION;
  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initialThemeScript(storageAllowed) }} /></head>
      <body>
        <JournalSkipLink />
        <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" telemetry={false}>
          <PrivacyProvider initialFunctionalStorage={storageAllowed}><ThemeProvider>{children}</ThemeProvider></PrivacyProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
