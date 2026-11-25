import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";

import { ThemeProvider } from "@/components/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "Villamoros Journal — Ideas, sistemas y tecnología",
  description:
    "Ensayos y experiencias sobre ingeniería de software, arquitectura de sistemas, inteligencia artificial y pensamiento tecnológico.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var k='villamoros-journal:theme:v1',p=localStorage.getItem(k)||'system',d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'ink':'paper';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}})()` }} />
        <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up">
          <ThemeProvider>{children}</ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
