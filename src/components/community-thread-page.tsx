import { notFound } from "next/navigation";
import { z } from "zod";

import type { CommunityLocale } from "@/modules/community/contracts";
import { CommunityDiscussions } from "./community-discussions";
import { HomeHeader } from "./home-header";

export function CommunityThreadPage({ locale, id }: { locale: CommunityLocale; id: string }) {
  if (!z.uuid().safeParse(id).success) notFound();
  return <>
    <HomeHeader articleAlternate={null} />
    <main id="journal-main" tabIndex={-1} className="community-shell page-shell" lang={locale}>
      <h1>{locale === "es" ? "Conversación" : "Discussion"}</h1>
      <CommunityDiscussions locale={locale} source={{ view: "thread", id }} />
    </main>
  </>;
}
