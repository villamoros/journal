import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StudioEditorEntry } from "@/components/studio-editor";
import { waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { z } from "zod";
import { StudioShell } from "@/components/studio-shell";
import { studioId } from "@/modules/studio/contracts";
import { editableTextSection, plainSummary } from "@/modules/studio/repository";
import { loadStudioData, requireStudioPageOwner, studioAccess, studioRepository } from "@/modules/studio/service";
import { publicationSchedule } from "@/modules/studio/publication-schedule";

export const metadata = { title: "Editor — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string | string[] }>;
}) {
  await requireStudioPageOwner();
  const id = studioId.safeParse((await params).id);
  const access = studioAccess();
  if (!id.success || !access.drafts) notFound();
  const repository = studioRepository();
  const [schema, scheduled] = await Promise.all([loadStudioData(repository.bodyReady), loadStudioData(() => publicationSchedule(id.data))]);
  const bodyReady = schema.available && schema.data;
  const revision = z.iso.datetime({ offset: true }).safeParse((await searchParams).revision);
  const read = () => repository.get(id.data, bodyReady);
  const result = await loadStudioData(() => revision.success
    ? waitForEditorialRevision(read, revision.data).then((edition) => edition ?? undefined)
    : read());
  if (!result.available) return <StudioShell title="Editor" description="Edición de artículos" active="/admin/editorial">
    <p className="studio-panel" role="status">No se pudo cargar el borrador de Hygraph.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  if (result.data === undefined) return <StudioShell title="Cargando borrador" active="/admin/editorial">
    <p className="studio-panel" role="status">Hygraph todavía está preparando la nueva revisión. Recarga esta página en unos segundos.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  if (!result.data) return <StudioShell title="Borrador no disponible" active="/admin/editorial">
    <p className="studio-panel" role="status">El borrador ya no está disponible en Hygraph.</p>
    <Link href="/admin/editorial">← Volver a Editorial</Link>
  </StudioShell>;
  const { summary, bodyBlocks, ...edition } = result.data;
  const job = scheduled.available ? scheduled.data : undefined;
  const schedule = job?.status === "pending" || job?.status === "failed"
    ? { at: job.scheduled_at.toISOString(), status: job.status, stale: job.revision !== edition.updatedAt, error: job.error_code } as const : undefined;
  const sections = bodyBlocks.flatMap((block) => {
    const section = editableTextSection(block);
    return section ? [section] : [];
  });
  return <StudioShell title="Editor de artículo" active="/admin/editorial" writing>
    <StudioEditorEntry key={edition.id}
      edition={{ ...edition, bodyBlocks }}
      summary={summary ? plainSummary(summary.raw) : ""} sections={sections}
      initialAnchor={`section-${randomUUID()}`} bodyReady={bodyReady} writable={access.write} openEditor={revision.success}
      schedule={schedule} workerConfigured={Boolean(process.env.CRON_SECRET?.trim())} />
  </StudioShell>;
}
