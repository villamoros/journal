import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StudioEditor } from "@/components/studio-editor";
import { StudioShell } from "@/components/studio-shell";
import { studioId } from "@/modules/studio/contracts";
import { editableTextSection, plainSummary } from "@/modules/studio/repository";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Editor — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireStudioPageOwner();
  const id = studioId.safeParse((await params).id);
  const access = studioAccess();
  if (!id.success || !access.drafts) notFound();
  const repository = studioRepository();
  const schema = await loadStudioData(repository.bodyReady);
  const bodyReady = schema.available && schema.data;
  const result = await loadStudioData(() => repository.get(id.data, bodyReady));
  if (!result.available) return <StudioShell title="Editor" description="Edición de artículos" active="/admin/editorial">
    <p className="studio-panel" role="status">No se pudo cargar el borrador de Hygraph.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  if (!result.data) return <StudioShell title="Borrador no disponible" active="/admin/editorial">
    <p className="studio-panel" role="status">El borrador ya no está disponible en Hygraph.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  const { summary, bodyBlocks, ...edition } = result.data;
  const sections = bodyBlocks.flatMap((block) => {
    const section = editableTextSection(block);
    return section ? [section] : [];
  });
  return <StudioShell title="Editor de artículo" active="/admin/editorial" writing>
    <StudioEditor key={`${edition.id}:${edition.updatedAt}`}
      edition={{ ...edition, bodyBlocks }}
      summary={summary ? plainSummary(summary.raw) : ""} sections={sections}
      initialAnchor={`section-${randomUUID()}`} bodyReady={bodyReady} writable={access.write} />
  </StudioShell>;
}
