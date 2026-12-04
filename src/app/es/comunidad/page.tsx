import type { Metadata } from "next";

import { CommunityFeed } from "@/components/community-feed";
import { HomeHeader } from "@/components/home-header";
import { journalPathAlternates } from "@/shared/config/site-url";

export const metadata: Metadata = {
  title: "Comunidad — Villamoros Journal",
  description: "Conversaciones, preguntas, ideas y recursos sobre ingeniería, arquitectura y tecnología.",
  alternates: journalPathAlternates("es", "/comunidad"),
};

export default function CommunityPage() {
  return (
    <>
      <HomeHeader />
      <main id="journal-main" tabIndex={-1} className="community-page">
        <div className="side-index community-side-index" aria-hidden="true"><span>05 / Comunidad</span><i /></div>
        <div className="community-shell page-shell">
          <header className="community-intro">
            <div className="community-intro-copy">
              <div className="eyebrow"><span />05 / Comunidad</div>
              <h1>Comunidad <em>del Journal</em></h1>
              <p>Un espacio para discutir, preguntar, compartir ideas y construir conocimiento en torno a la ingeniería, la arquitectura y la tecnología.</p>
            </div>
            <div className="community-tree" aria-hidden="true">
              <svg viewBox="0 0 220 140"><path d="M108 121c4-20 0-36 6-55 4-12 14-27 18-43M112 74c-13-17-29-22-43-27M116 61c18-8 36-8 52-3M129 34c-10-10-18-14-29-17M106 119c-12 4-26 7-39 5M84 128c17-3 37 1 56 0" /><path d="M60 44c8-16 24-18 35-9 2-18 23-26 36-12 12-11 32-4 31 10 20-5 34 14 23 29 8 11-2 25-17 24-5 16-28 17-38 6-11 14-34 8-36-7-18 9-34-8-25-23-12-2-15-14-9-18Z" /></svg>
            </div>
            <blockquote>“El conocimiento crece<br />cuando se comparte,<br />se cuestiona y se contrasta.”<span /></blockquote>
          </header>
          <CommunityFeed />
        </div>
      </main>
    </>
  );
}
