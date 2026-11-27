"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOwner } from "@/modules/identity/auth/owner";
import { monthPattern } from "./dates";
import { createEditorialPlan, removeEditorialPlan, saveNewsletterDraft } from "./operations-store";

const draft = z.object({
  id: z.uuid(), title: z.string().trim().min(3).max(150), revision: z.coerce.number().int().nonnegative(),
  subjectEs: z.string().trim().max(160), subjectEn: z.string().trim().max(160),
  bodyEs: z.string().trim().max(5000), bodyEn: z.string().trim().max(5000),
});

export async function saveNewsletter(_: string, data: FormData) {
  await requireOwner();
  const parsed = draft.safeParse(Object.fromEntries(data));
  if (!parsed.success) return "Revisa el título y la longitud de los campos.";
  let id: string | null;
  try { id = await saveNewsletterDraft(parsed.data); }
  catch { return "No se pudo guardar el borrador."; }
  if (!id) return "Otra sesión actualizó el borrador. Abre la última versión antes de guardar.";
  revalidatePath("/admin/newsletter");
  redirect(`/admin/newsletter?id=${id}&saved=1`);
}

const plan = z.object({
  id: z.uuid(), title: z.string().trim().min(3).max(150), day: z.iso.date().regex(/^20\d{2}-/), language: z.enum(["es", "en"]),
});

export async function saveCalendarPlan(_: string, data: FormData) {
  await requireOwner();
  const parsed = plan.safeParse(Object.fromEntries(data));
  if (!parsed.success) return "Revisa el título, la fecha y el idioma.";
  try { await createEditorialPlan(parsed.data); }
  catch { return "No se pudo guardar la planificación editorial."; }
  revalidatePath("/admin/calendario");
  redirect(`/admin/calendario?month=${parsed.data.day.slice(0, 7)}`);
}

export async function deleteCalendarPlan(data: FormData) {
  await requireOwner();
  const id = z.uuid().safeParse(data.get("id"));
  const month = z.string().regex(monthPattern).safeParse(data.get("month"));
  if (!id.success || !month.success) return;
  await removeEditorialPlan(id.data);
  revalidatePath("/admin/calendario");
}

export async function refreshEditorialCache() {
  await requireOwner();
  for (const locale of ["es", "en"]) {
    for (const path of ["", "/articulos", "/disciplinas", "/series", "/rss.xml"]) revalidatePath(`/${locale}${path}`);
    revalidatePath(`/${locale}/articulos/[slug]`, "page");
  }
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  return "Se solicitó la revalidación del catálogo público.";
}
