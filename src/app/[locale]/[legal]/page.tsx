import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeHeader } from "@/components/home-header";
import { legalPaths, LEGAL_VERSION, type LegalLocale } from "@/modules/privacy/contracts";
import { getLegalPolicy, legalSources, type LegalPageKind } from "@/modules/privacy/policies";
import { journalPathAlternates, journalSiteUrl } from "@/shared/config/site-url";

type Props = { params: Promise<{ locale: string; legal: string }> };
const kinds = ["terms", "privacy", "cookies"] as const;

function route(raw: Awaited<Props["params"]>) {
  if (raw.locale !== "es" && raw.locale !== "en") notFound();
  const locale: LegalLocale = raw.locale;
  const kind = kinds.find((value) => legalPaths[locale][value] === `/${locale}/${raw.legal}`);
  if (!kind) notFound();
  return { locale, kind };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, kind } = route(await params);
  const title = `${getLegalPolicy(locale, kind).title} — Villamoros Journal`;
  const origin = journalSiteUrl();
  const forLocale = (language: LegalLocale) => origin ? new URL(legalPaths[language][kind], origin).href : legalPaths[language][kind];
  return { title, alternates: { ...journalPathAlternates(locale, "", false),
    canonical: forLocale(locale), languages: { es: forLocale("es"), en: forLocale("en") } } };
}

export default async function LegalPage({ params }: Props) {
  const { locale, kind } = route(await params);
  const policy = getLegalPolicy(locale, kind);
  const renderSources = (page: LegalPageKind) => page === "terms"
    ? [["Ley 23 de 1982", "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3431"]]
    : legalSources;
  return <>
    <HomeHeader articleAlternate={legalPaths[locale === "es" ? "en" : "es"][kind]} />
    <main id="journal-main" tabIndex={-1} className="legal-page page-shell" lang={locale}>
      <header><p className="legal-kicker">{locale === "es" ? "Información legal" : "Legal information"} · Villamoros Journal</p>
        <h1>{policy.title}</h1><time dateTime={LEGAL_VERSION}>{locale === "es" ? "Vigente desde el 27 de noviembre de 2026" : "Effective 27 November 2026"}</time></header>
      {policy.sections.map((section) => <section key={section.heading}>
        <h2>{section.heading}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>)}
      <section><h2>{locale === "es" ? "Referencias" : "References"}</h2><ul>
        {renderSources(kind).map(([label, url]) => <li key={url}><a href={url}>{label} ↗</a></li>)}
      </ul></section>
    </main>
  </>;
}
