import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { revalidateEditorialPublicPages } from "@/modules/editorial/revalidate";
import { announceSeriesPublication } from "@/modules/editorial/series-notifications";
import { runScheduledPublications } from "@/modules/studio/publication-schedule";
import { studioRepository } from "@/modules/studio/service";
import { postgres } from "@/shared/db/postgres";

export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const owner = process.env.OWNER_CLERK_USER_ID?.trim();
  if (!owner) return Response.json({ error: "scheduler_not_configured" }, { status: 503 });
  const ids = await runScheduledPublications(postgres(), studioRepository(true), owner);
  if (ids.length) {
    revalidateEditorialPublicPages();
    revalidatePath("/admin/calendario");
    after(async () => { await Promise.allSettled(ids.map(announceSeriesPublication)); });
  }
  return Response.json({ published: ids.length }, { headers: { "cache-control": "no-store" } });
}
