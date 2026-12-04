import { randomUUID } from "node:crypto";
import Link from "next/link";
import Image from "next/image";
import { z } from "zod";
import { StudioOperationForm } from "@/components/studio-operation-form";
import { StudioShell } from "@/components/studio-shell";
import { saveNewsletter } from "@/modules/studio/operations-actions";
import { studioCampaigns } from "@/modules/studio/operations-data";
import { newsletterDrafts } from "@/modules/studio/operations-store";
import { loadStudioData, requireStudioPageOwner } from "@/modules/studio/service";

export const metadata = { title: "Newsletter — Journal Studio", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStudioPageOwner();
  const params = await searchParams;
  const id = z.uuid().safeParse(params.id).data;
  const language = params.lang === "en" ? "en" : "es";
  const [drafts, remote] = await Promise.all([
    loadStudioData(async () => newsletterDrafts(id)), loadStudioData(studioCampaigns),
  ]);
  const draft = drafts.available ? drafts.data.selected : undefined;
  const body = language === "en" ? draft?.bodyEn : draft?.bodyEs;
  const subject = language === "en" ? draft?.subjectEn : draft?.subjectEs;
  return <StudioShell active="/admin/newsletter" title="Newsletter" description="Prepara ediciones en español e inglés y consulta tus campañas en Brevo."
    action={drafts.available ? <Link className="button primary" href="/admin/newsletter#campana">＋ Nuevo borrador</Link> : undefined}>
    <div className="studio-newsletter">
      <aside className="studio-panel">
        <h2>Borradores de Studio</h2><p className="studio-muted">Guardados en PostgreSQL.</p>
        {!drafts.available ? <p>El almacenamiento editorial no está disponible.</p> : drafts.data.recent.length ? <ul className="studio-list">
          {drafts.data.recent.map((item) => <li key={item.id}><Link href={`/admin/newsletter?id=${item.id}`} aria-current={id === item.id ? "page" : undefined}>{item.title}</Link></li>)}
        </ul> : <p>Aún no hay borradores.</p>}
        <h2>Campañas recientes en Brevo</h2><p className="studio-muted">Hasta 10 campañas. Brevo informa el estado y las entregas.</p>
        {!remote.available ? <p role="status">No se pudo consultar el historial de Brevo.</p> :
          remote.data.status === "unconfigured" ? <p>Configura la credencial de Brevo para consultar campañas.</p> :
          remote.data.status === "denied" ? <p role="status">Brevo rechazó el acceso. Comprueba la credencial y el acceso desde este entorno.</p> :
          !remote.data.campaigns.length ? <p>Aún no hay campañas en Brevo.</p> : <ul className="studio-list">
            {remote.data.campaigns.map((campaign) => <li key={campaign.id}><div><strong>{campaign.name}</strong><small>{campaign.status === "sent" ? "Enviada" : campaign.status}</small>
              {campaign.statistics?.globalStats?.delivered != null && <small>{campaign.statistics.globalStats.delivered} entregas</small>}</div></li>)}
          </ul>}
      </aside>
      <section className="studio-panel studio-campaign-preview">
        <div className="studio-panel-heading"><h2>Vista previa guardada</h2>{draft && <nav className="studio-tabs" aria-label="Idioma de la vista previa">
          {(["es", "en"] as const).map((lang) => <Link key={lang} href={`/admin/newsletter?id=${draft.id}&lang=${lang}`} aria-current={lang === language ? "page" : undefined}>{lang.toUpperCase()}</Link>)}
        </nav>}</div>
        <Image src="/images/editorial/lighthouse.webp" alt="" width={780} height={300} />
        <div lang={language}><small>Villamoros Journal</small><h3>{subject || (language === "en" ? "Subject" : "Asunto")}</h3>
          <p>{body || (language === "en" ? "The saved edition will appear here." : "El contenido guardado de la edición aparecerá aquí.")}</p></div>
      </section>
      <section className="studio-panel" id="campana">
        <h2>{id ? "Editar borrador" : "Nuevo borrador"}</h2>
        {params.saved === "1" && draft && <p role="status">Borrador guardado.</p>}
        {drafts.available && (!id || draft) ? <StudioOperationForm key={draft?.id ? `${draft.id}:${draft.revision}` : "new"} action={saveNewsletter} label="Guardar borrador">
          <input type="hidden" name="id" value={draft?.id ?? randomUUID()} /><input type="hidden" name="revision" value={draft?.revision ?? 0} />
          <label>Título interno<input name="title" required minLength={3} maxLength={150} defaultValue={draft?.title} /></label>
          <label>Asunto (ES)<input name="subjectEs" maxLength={160} defaultValue={draft?.subjectEs} /></label>
          <label>Cuerpo (ES)<textarea name="bodyEs" rows={4} maxLength={5000} defaultValue={draft?.bodyEs} /></label>
          <label>Asunto (EN)<input name="subjectEn" maxLength={160} defaultValue={draft?.subjectEn} /></label>
          <label>Cuerpo (EN)<textarea name="bodyEn" rows={4} maxLength={5000} defaultValue={draft?.bodyEn} /></label>
        </StudioOperationForm> : <p>{drafts.available ? "No se encontró el borrador." : "No se pudo acceder al almacenamiento editorial."}</p>}
        <p className="studio-muted">El guardado prepara el borrador en Studio. El envío de campañas se gestiona en Brevo.</p>
      </section>
    </div>
  </StudioShell>;
}
