import Link from "next/link";
import { notFound } from "next/navigation";

import { StudioEditor } from "@/components/studio-editor";
import { StudioShell } from "@/components/studio-shell";
import { studioId } from "@/modules/studio/contracts";
import { plainSummary } from "@/modules/studio/repository";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Editor — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireStudioPageOwner();
  const id = studioId.safeParse((await params).id);
  const access = studioAccess();
  if (!id.success || !access.drafts) notFound();
  const result = await loadStudioData(() => studioRepository().get(id.data));
  if (!result.available) return <StudioShell title="Editor" description="Edición de artículos" active="/admin/editorial">
    <p className="studio-panel" role="status">No se pudo cargar el borrador de Hygraph.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  if (!result.data) notFound();
  const { summary, ...edition } = result.data;
  return <StudioShell title="Editor de artículo" description={edition.title} active="/admin/editorial">
    <Link href="/admin/editorial">← Volver a Editorial</Link>
    <StudioEditor key={`${edition.id}:${edition.updatedAt}`} edition={edition} summary={summary ? plainSummary(summary.raw) : ""} writable={access.write} />
  </StudioShell>;
}
