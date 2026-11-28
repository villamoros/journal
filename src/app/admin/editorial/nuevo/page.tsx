import Link from "next/link";
import { StudioCreateForm } from "@/components/studio-editor";
import { StudioShell } from "@/components/studio-shell";
import { StudioNotice } from "@/components/studio-notice";
import { requireStudioPageOwner, studioAccess } from "@/modules/studio/service";

export const metadata = { title: "Nuevo artículo — Journal Studio", robots: { index: false, follow: false } };

export default async function Page() {
  await requireStudioPageOwner();
  const { write } = studioAccess();
  return <StudioShell active="/admin/editorial" title="Nuevo artículo" description="Crea una edición en borrador y continúa en el editor.">
    <Link href="/admin/editorial">← Volver a Editorial</Link>
    {!write && <StudioNotice variant="warning" title="La creación de borradores está deshabilitada"
      action={<Link className="button secondary" href="/admin/configuracion#integraciones">Ver estado de Hygraph</Link>}>
      Configura <code>HYGRAPH_STUDIO_API_TOKEN</code> en el entorno del servidor para habilitar la escritura.
    </StudioNotice>}
    <section className="studio-panel">
      <h2>Datos del borrador</h2>
      <StudioCreateForm writable={write} />
    </section>
  </StudioShell>;
}
