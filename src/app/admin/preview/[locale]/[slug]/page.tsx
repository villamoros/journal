import { notFound } from "next/navigation";

import { EditorialArticle } from "@/components/editorial-article-page";
import { articleLocaleSchema, parseArticleSlug } from "@/modules/editorial/articles/article-contract";
import { queryDraftDetail } from "@/modules/editorial/articles/article-service";
import { AuthenticationRequiredError, OwnerAccessRequiredError, requireOwner } from "@/modules/identity/auth/owner";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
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

  const article = await queryDraftDetail(locale.data, slug).catch(() => undefined);
  if (article === null) notFound();
  if (!article) return <main className="page-shell archive-empty" lang={locale.data}>
    <h1>{locale.data === "es" ? "Vista previa no disponible" : "Preview unavailable"}</h1>
  </main>;
  return <EditorialArticle locale={locale.data} article={article} preview />;
}
