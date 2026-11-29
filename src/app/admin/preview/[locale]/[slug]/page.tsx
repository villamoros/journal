import { notFound } from "next/navigation";

import { EditorialArticle } from "@/components/editorial-article-page";
import { articleLocaleSchema, parseArticleSlug } from "@/modules/editorial/articles/article-contract";
import { waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { z } from "zod";
import { queryDraftDetail } from "@/modules/editorial/articles/article-service";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage({ params, searchParams }: {
  params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ revision?: string | string[] }>;
}) {
  try {
    await requireOwner();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError || error instanceof OwnerAccessRequiredError) notFound();
    throw error;
  }

  const { locale: value, slug } = await params;
  const locale = articleLocaleSchema.safeParse(value);
  if (!locale.success) notFound();
  try {
    if (parseArticleSlug(slug) !== slug) notFound();
  } catch {
    notFound();
  }

  const expected = z.iso.datetime({ offset: true }).safeParse((await searchParams).revision);
  const read = () => queryDraftDetail(locale.data, slug);
  const article = await (expected.success ? waitForEditorialRevision(read, expected.data).then((result) => result ?? undefined)
    : read()).catch(() => undefined);
  if (article === null) notFound();
  if (!article) return <main className="page-shell archive-empty" lang={locale.data}>
    <h1>{locale.data === "es" ? "Vista previa no disponible" : "Preview unavailable"}</h1>
    {expected.success && <p>{locale.data === "es" ? "Si acabas de guardar el borrador, vuelve a cargar esta página." : "Reload this page if you just saved the draft."}</p>}
  </main>;
  return <EditorialArticle locale={locale.data} article={article} preview />;
}
