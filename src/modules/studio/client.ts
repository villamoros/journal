import { z } from "zod";
import { draftEdition, studioId, type StudioCommand } from "./contracts";

const receipt = z.object({
  id: studioId.optional(), revision: draftEdition.shape.updatedAt.optional(),
  deleted: z.boolean().optional(), savedSections: draftEdition.shape.bodyBlocks.optional(),
});

export const studioMessages: Record<string, string> = {
  schedule_in_past: "Selecciona una fecha futura en hora de Bogotá.",
  schedule_unavailable: "No se pudo consultar o actualizar la programación.",
  provider_unavailable: "Hygraph no confirmó la publicación. Revisa la programación.",
  markdown_empty: "El archivo no tiene contenido de artículo después del título.",
  markdown_section_limit: "Una sección supera el límite de texto. Divide el contenido con encabezados o acorta el encabezado.",
  markdown_block_limit: "Un bloque supera los límites del Journal. Revisa la longitud del código, la cita o las dimensiones de la tabla.",
  markdown_import_rolled_back: "Hygraph rechazó un lote y Studio retiró los bloques que alcanzó a importar. Recarga el borrador antes de reintentar.",
  markdown_import_partial: "La importación se interrumpió. Recarga y revisa qué bloques quedaron guardados antes de volver a importar el archivo.",
  import_confirmation_pending: "Hay una importación sin confirmar para esta revisión. Abre el borrador y revisa los bloques antes de continuar.",
  import_operation_mismatch: "La operación corresponde a otra revisión o archivo. Abre el borrador para comprobar su estado.",
  import_storage_unavailable: "El registro de importaciones no está disponible. El archivo sigue en tu equipo.",
  hygraph_permission: "El token de Studio carece del permiso de Hygraph para esta operación.",
  hygraph_request_limit: "Hygraph rechazó la solicitud por tamaño. Reduce la extensión del bloque o guarda los cambios en secciones más pequeñas.",
  hygraph_schema: "El esquema de Hygraph no admite un campo o componente que requiere esta operación.",
  hygraph_validation: "Hygraph rechazó el formato de un campo o bloque del borrador.",
  hygraph_timeout: "Hygraph tardó demasiado en responder. Recarga el borrador para confirmar qué cambios se guardaron.",
  invalid_input: "Revisa el título y los límites de los campos.",
  revision_conflict: "Hay una versión más reciente en Hygraph. Conserva tus cambios antes de recargar.",
  language_unavailable: "Este idioma todavía no está habilitado en Hygraph.",
  schema_requires_hygraph: "El esquema de Hygraph requiere campos adicionales para crear esta edición.",
  route_exists: "Ya existe una edición con esta ruta en el idioma seleccionado.",
  route_mismatch: "La ruta cambió en Hygraph. Recarga la edición para continuar.",
  body_required: "Guarda al menos una sección antes de publicar.",
  body_schema_unavailable: "Hygraph todavía no admite el cuerpo. Tu texto sigue disponible en esta pestaña.",
  section_empty: "Escribe texto en cada sección que quieras guardar.",
  section_read_only: "Una sección cambió o contiene formato avanzado. Recarga la edición antes de modificarla.",
  section_limit: "La edición alcanzó el límite de secciones.",
  invalid_body: "El cuerpo supera los límites del editor. Divide las secciones muy largas.",
  image_unavailable: "Selecciona una imagen que siga publicada en Hygraph.",
  formatted_summary: "El resumen contiene formato. Edítalo en Hygraph.",
  write_not_configured: "Falta configurar el token de escritura de Studio.",
  draft_missing: "El borrador ya no está disponible.",
  hygraph_rejected: "Hygraph rechazó la operación. Comprueba los permisos de la credencial de Studio y el estado de la edición.",
  sign_in_required: "Tu sesión expiró. Inicia sesión de nuevo.",
  owner_required: "Solo la cuenta propietaria puede modificar artículos.",
};

export async function sendStudioCommand(command: StudioCommand) {
  const response = await fetch("/api/studio", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result);
    throw new Error(error.data?.error ?? "missing_result");
  }
  const parsed = receipt.safeParse(result);
  if (!parsed.success) throw new Error("missing_result");
  return parsed.data;
}

export function studioErrorMessage(cause: unknown) {
  return (cause instanceof Error && studioMessages[cause.message]) || "La operación no se pudo confirmar. Revisa la edición en Hygraph antes de reintentar.";
}
