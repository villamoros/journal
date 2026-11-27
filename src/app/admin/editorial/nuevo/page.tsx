import Link from "next/link";
import { StudioCreateForm } from "@/components/studio-editor";
import { StudioShell } from "@/components/studio-shell";
import { requireStudioPageOwner, studioAccess } from "@/modules/studio/service";

export const metadata = { title: "Nuevo artículo — Journal Studio", robots: { index: false, follow: false } };

export default async function Page() {
  await requireStudioPageOwner();
  const { write } = studioAccess();
  return <StudioShell active="/admin/editorial" title="Nuevo artículo" description="Crea una edición en borrador y continúa en el editor.">
    <Link href="/admin/editorial">← Volver a Editorial</Link>
    {!write && <section className="studio-panel" role="status">
      <p>Para crear el borrador, configura <code>HYGRAPH_STUDIO_API_TOKEN</code> en el entorno del servidor y reinicia la aplicación.</p>
      <Link href="/admin/configuracion#integraciones">Ver estado de Hygraph →</Link>
    </section>}
    <section className="studio-panel">
      <h2>Datos del borrador</h2>
      <StudioCreateForm writable={write} />
    </section>
  </StudioShell>;
}
