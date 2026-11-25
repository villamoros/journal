import type { Metadata } from "next";
import Image from "next/image";

import { ArticleArchive } from "@/components/article-archive";
import { HomeHeader } from "@/components/home-header";
import { loadEditorialFeed } from "@/modules/editorial/articles/article-service";

export const metadata: Metadata = { title: "Editorial archive — Villamoros Journal", description: "Bilingual essays and articles about software engineering, architecture, AI and complex systems." };

export default async function EnglishArticlesPage() {
  const feed = await loadEditorialFeed("en");
  return <><HomeHeader /><main className="archive-page" id="archive-top"><div className="side-index archive-side-index" aria-hidden="true"><span>02 / Archive</span><i /></div><div className="archive-layout page-shell"><div className="archive-main english-archive"><header className="archive-intro"><div><div className="eyebrow"><span />02 / Articles</div><h1>Editorial archive</h1><p>Essays, articles and reflections about software engineering, architecture, artificial intelligence and complex systems design.</p><em>Bilingual writing (ES / EN) about technology, systems and strategic thinking.</em></div><div className="archive-intro-image"><Image src="/images/editorial/coastal-cliffs.png" alt="Mediterranean cliffs by the sea" fill loading="eager" fetchPriority="high" sizes="38vw" /></div></header><ArticleArchive articles={feed.items} locale="en" source={feed.source} /></div></div></main></>;
}
