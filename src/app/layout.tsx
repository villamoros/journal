import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";

import { ThemeProvider } from "@/components/theme-provider";
import { PrivacyProvider } from "@/components/privacy-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "Villamoros Journal — Ideas, sistemas y tecnología",
  description:
    "Ensayos y experiencias sobre ingeniería de software, arquitectura de sistemas, inteligencia artificial y pensamiento tecnológico.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: `(function(){var p=matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=p?'ink':'paper';document.documentElement.style.colorScheme=p?'dark':'light'})()` }} />
        <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" telemetry={false}>
          <PrivacyProvider><ThemeProvider>{children}</ThemeProvider></PrivacyProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
