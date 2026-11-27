import Link from "next/link";

import { StudioShell } from "@/components/studio-shell";
import { loadStudioData, requireStudioPageOwner, studioRepository } from "@/modules/studio/service";

export const metadata = { title: "Biblioteca editorial — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ chapter?: string }> }) {
  await requireStudioPageOwner();
  const { chapter: selection } = await searchParams;
  const result = await loadStudioData(() => studioRepository().library());
  const data = result.available ? result.data : null;
  const chapter = data?.chapters.find((item) => item.id === selection) ?? data?.chapters[0];
  const part = data?.parts.find((item) => item.id === chapter?.seriesPart?.id);
  const volume = data?.volumes.find((item) => item.id === part?.seriesVolume?.id);
  const series = data?.series.find((item) => item.id === volume?.serie?.id);
  const entries = data?.entries.filter((item) => item.seriesChapter?.id === chapter?.id && chapter !== undefined) ?? [];
  return <StudioShell active="/admin/biblioteca" title="Biblioteca editorial" description="Consulta la jerarquía publicada de series, volúmenes, partes y capítulos.">
    <div className="studio-library">
    <section className="studio-panel studio-tree">
      <h2>Estructura publicada</h2>
      {!data ? <p role="status">No se pudo consultar la estructura de Hygraph.</p> :
        !data.series.length ? <p>Aún no hay series publicadas.</p> :
          data.series.map((series) => <details key={series.id} open>
            <summary>{series.name}</summary>
            {data.volumes.filter((item) => item.serie?.id === series.id).map((itemVolume) => <details key={itemVolume.id} open={itemVolume.id === volume?.id}>
              <summary>{itemVolume.title}</summary>
              {data.parts.filter((item) => item.seriesVolume?.id === itemVolume.id).map((itemPart) => <details key={itemPart.id} open={itemPart.id === part?.id}>
                <summary>{itemPart.title}</summary>
                <ul>{data.chapters.filter((item) => item.seriesPart?.id === itemPart.id).map((item) => <li key={item.id}>
                  <Link href={`/admin/biblioteca?chapter=${item.id}`} aria-current={item.id === chapter?.id ? "page" : undefined}>{item.title}</Link>
                </li>)}</ul>
              </details>)}
            </details>)}
          </details>)}
      {data && Object.values(data).some((entries) => entries.length === 50) && <p>Esta vista muestra hasta 50 registros de cada tipo.</p>}
    </section>
    <section className="studio-panel">
      {chapter ? <>
        <small>{[series?.name, volume?.title, part?.title].filter(Boolean).join(" › ")}</small><h2>{chapter.title}</h2>
        <h3>Artículos del capítulo</h3>
        {entries.length ? <ol className="studio-list">{entries.map((item) => <li key={item.id}>
          <Link href={`/${item.language.toLowerCase()}/articulos/${item.slug}`}>{item.title}</Link><span className="studio-tag" data-active="true">{item.language.toUpperCase()} · Publicado</span>
        </li>)}</ol> : <p>El capítulo todavía no tiene ediciones publicadas en esta vista.</p>}
      </> : <><h2>Artículos del capítulo</h2><p>Elige un capítulo publicado para ver sus artículos.</p></>}
    </section>
    <aside className="studio-panel"><h2>Propiedades del capítulo</h2>
      {chapter ? <dl className="studio-list"><div><dt>Estado</dt><dd>Publicado</dd></div><div><dt>Ediciones visibles</dt><dd>{entries.length}</dd></div>
        <div><dt>Idiomas</dt><dd>{[...new Set(entries.map((item) => item.language.toUpperCase()))].join(" · ") || "—"}</dd></div></dl> : <p>Sin capítulo seleccionado.</p>}
    </aside>
    </div>
  </StudioShell>;
}
