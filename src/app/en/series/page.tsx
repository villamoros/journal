import type { Metadata } from "next";
import { HomeHeader } from "@/components/home-header";
import { SeriesCatalog } from "@/components/series-catalog";

export const metadata: Metadata = { title: "Academic series — Villamoros Journal", description: "Article collections organized into volumes and chapters for progressive learning." };
export default function EnglishSeriesPage() { return <><HomeHeader /><main className="series-page"><div className="side-index series-side-index" aria-hidden="true"><span>04 / Series</span><i /></div><div className="series-shell page-shell"><header className="series-intro"><div><div className="eyebrow"><span />04 / Series</div><h1>Academic <em>series</em></h1></div><p>Article collections that explore a topic in depth, organized into volumes and chapters. A structured path for building knowledge progressively.</p></header><SeriesCatalog locale="en" /></div></main></> }
