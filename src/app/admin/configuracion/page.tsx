import Link from "next/link";
import { StudioOperationForm } from "@/components/studio-operation-form";
import { StudioShell } from "@/components/studio-shell";
import { journalSiteUrl } from "@/shared/config/site-url";
import { refreshEditorialCache } from "@/modules/studio/operations-actions";
import { postgres } from "@/shared/db/postgres";
import { loadStudioData, requireStudioPageOwner, studioAccess } from "@/modules/studio/service";

export const metadata = { title: "Configuración — Journal Studio", robots: { index: false, follow: false } };

export default async function Page() {
  await requireStudioPageOwner();
  const access = studioAccess();
  const canonical = journalSiteUrl();
  const storage = await loadStudioData(() => postgres().query("SELECT count(*) FROM editorial_plans WHERE false"));
  return <StudioShell active="/admin/configuracion" title="Configuración" description="Consulta los ajustes del Journal y el estado de las integraciones.">
    <nav className="studio-tabs" aria-label="Ajustes"><a href="#general">General</a><a href="#integraciones">Integraciones</a><a href="#equipo">Equipo y acceso</a><a href="#mantenimiento">Mantenimiento</a></nav>
    <div className="studio-config-grid">
    <section className="studio-panel" id="general">
      <h2>Información del sitio</h2>
      <dl className="studio-list">
        <div><dt>Nombre</dt><dd>Villamoros Journal</dd></div>
        <div><dt>Dominio canónico</dt><dd>{canonical?.host || "Sin configurar"}</dd></div>
        <div><dt>Zona horaria editorial</dt><dd>América/Bogotá</dd></div>
        <div><dt>Idiomas del sitio</dt><dd>Español e inglés</dd></div>
      </dl>
      <Link href="/es">Ver sitio público ↗</Link>
    </section>
    <section className="studio-panel" id="integraciones">
      <h2>Integraciones</h2>
      <dl className="studio-list">
        <div><dt>Clerk · Acceso del propietario</dt><dd>Sesión verificada</dd></div>
        <div><dt>Hygraph · Endpoint de contenido</dt><dd>{process.env.HYGRAPH_CONTENT_API_URL ? "Configurado" : "Pendiente"}</dd></div>
        <div><dt>Hygraph · Vista previa</dt><dd>{access.preview ? "Token configurado" : access.write ? "Usa el token de Studio" : "Pendiente"}</dd></div>
        <div><dt>Hygraph · Escritura editorial</dt><dd>{access.write ? "Token configurado" : "Pendiente"}</dd></div>
        <div><dt>Brevo · Newsletter</dt><dd>{process.env.BREVO_API_KEY?.trim() ? "Credencial configurada" : "Pendiente"}</dd></div>
        <div><dt>Almacenamiento editorial</dt><dd>{storage.available ? "PostgreSQL disponible" : "No disponible"}</dd></div>
      </dl>
    </section>
    <section className="studio-panel" id="equipo"><h2>Equipo y acceso</h2>
      <p>La cuenta propietaria de Clerk tiene acceso a la administración. Los lectores usan Mi espacio.</p>
      <Link href="/admin/lectores">Abrir directorio de lectores →</Link>
      <p><Link href="/admin/privacidad">Consultar registro de privacidad →</Link></p>
    </section>
    <section className="studio-panel" id="mantenimiento"><h2>Regenerar caché editorial</h2>
      <p>Solicita la revalidación del catálogo, el mapa del sitio y los canales RSS.</p>
      <StudioOperationForm action={refreshEditorialCache} label="Revalidar catálogo" />
    </section>
    </div>
  </StudioShell>;
}
