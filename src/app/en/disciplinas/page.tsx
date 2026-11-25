import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeHeader } from "@/components/home-header";
import { ArrowRight, Book } from "@/components/icons";

export const metadata: Metadata = { title: "Disciplines — Villamoros Journal" };
const disciplines = [
  ["01","Software Architecture","Foundations, styles, patterns, quality attributes, documentation and distributed architecture.","/images/editorial/coastal-cliffs.png"],
  ["02","Software Engineering","Programming, testing, API design, databases, security, DevOps and software quality.","/images/editorial/modular-blocks.png"],
  ["03","Artificial Intelligence","LLM engineering, agents, RAG, evaluation, prompt engineering and applied AI systems.","/images/editorial/windswept-pine.png"],
  ["04","Product Design","Research, interaction design, UX, design systems and product experience.","/images/editorial/coastal-cliffs.png"],
  ["05","Systems Engineering","Systems thinking, modeling, complexity, integration and systems analysis.","/images/editorial/windswept-pine.png"],
  ["06","Technology Strategy","Product management, technical leadership, governance and investment decisions.","/images/editorial/modular-blocks.png"],
] as const;
export default function EnglishDisciplinesPage() { return <><HomeHeader /><main className="disciplines-page"><div className="side-index disciplines-side-index" aria-hidden="true"><span>03 / Disciplines</span><i /></div><div className="disciplines-shell page-shell"><header className="disciplines-intro"><div><div className="eyebrow"><span />03 / Disciplines</div><h1>Explore by <em>discipline</em></h1></div><p>Knowledge areas that structure the Journal, from software architecture to technology strategy, with practical ideas, methods and experience.</p></header><section className="disciplines-grid" aria-label="Journal disciplines">{disciplines.map(([number,title,description,image]) => <article className="discipline-card" key={title}><Link className="discipline-card-image" href="/en/articulos"><Image src={image} alt="" fill sizes="33vw" /></Link><div className="discipline-card-body"><div className="discipline-card-heading"><span>{number} /</span><div><h2><Link href="/en/articulos">{title}</Link></h2><small>{title}</small></div></div><p>{description}</p><footer><span><Book />12 articles</span><Link href="/en/articulos">Explore <ArrowRight /></Link></footer></div></article>)}</section></div></main></> }
