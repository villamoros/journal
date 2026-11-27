import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import { communityRepository } from "@/modules/community/database";

const monthMs = 30 * 24 * 60 * 60 * 1000;
export const readerPageSize = 8;
export type ReaderFilter = "all" | "active" | "new";

export async function studioReaders(query: string, filter: ReaderFilter, page: number) {
  const { users } = await clerkClient();
  const since = Date.now() - monthMs;
  const [results, total] = await Promise.all([
    users.getUserList({
      query: query || undefined, limit: readerPageSize + 1, offset: (page - 1) * readerPageSize,
      ...(filter === "new" ? { createdAtAfter: since } : {}),
      ...(filter === "active" ? { lastActiveAtAfter: since, orderBy: "-last_active_at" as const } : {}),
    }),
    users.getCount(),
  ]);
  return {
    total,
    hasNext: results.data.length > readerPageSize,
    readers: results.data.slice(0, readerPageSize).map((user) => ({
      id: user.id, name: user.fullName || user.username || "Cuenta sin nombre",
      email: user.primaryEmailAddress?.emailAddress, createdAt: user.createdAt, lastActiveAt: user.lastActiveAt,
      state: user.banned || user.locked ? "Restringida" : user.lastActiveAt && user.lastActiveAt >= since ? "Activa" : "Sin actividad reciente",
      owner: user.id === process.env.OWNER_CLERK_USER_ID,
    })),
  };
}

export async function studioReaderCount() {
  return (await clerkClient()).users.getCount();
}

const campaignResponse = z.object({
  campaigns: z.array(z.object({
    id: z.number(), name: z.string(), status: z.string(), subject: z.string().nullish(),
    sentDate: z.string().nullish(),
    statistics: z.object({
      globalStats: z.object({ delivered: z.number().optional(), uniqueViews: z.number().optional(), uniqueClicks: z.number().optional() }).nullish(),
    }).nullish(),
  })).default([]),
});

export async function studioCampaigns() {
  const key = process.env.BREVO_API_KEY?.trim();
  if (!key) return null;
  const url = new URL("https://api.brevo.com/v3/emailCampaigns");
  url.search = new URLSearchParams({ limit: "10", excludeHtmlContent: "true", statistics: "globalStats" }).toString();
  const response = await fetch(url, { headers: { "api-key": key }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error("brevo_unavailable");
  return campaignResponse.parse(await response.json()).campaigns;
}

export async function studioActivity(since: number) {
  return communityRepository().activity(since);
}
