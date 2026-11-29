import { z } from "zod";

const httpsUrl = z.url({ protocol: /^https$/ }).max(2048).refine((value) => {
  const url = new URL(value);
  return !url.username && !url.password;
});

export function videoEmbed(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    const host = url.hostname;
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"].includes(host)) {
      const id = url.pathname === "/watch" ? url.searchParams.get("v")
        : /^\/(?:shorts\/|embed\/)?([\w-]{11})\/?$/.exec(url.pathname)?.[1];
      if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const id = /^\/(?:video\/)?(\d{1,14})\/?$/.exec(url.pathname)?.[1];
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return;
  }
}

export const journalBlocks = [
  z.strictObject({ kind: z.literal("video"), url: httpsUrl.refine((url) => Boolean(videoEmbed(url))), title: z.string().trim().min(1).max(180) }),
  z.strictObject({ kind: z.literal("embed"), url: httpsUrl, title: z.string().trim().min(1).max(180), description: z.string().trim().max(500) }),
  z.strictObject({ kind: z.literal("newsletter"), url: httpsUrl, title: z.string().trim().min(1).max(180), description: z.string().trim().max(500) }),
] as const;
const journalBlock = z.discriminatedUnion("kind", journalBlocks);
export type JournalBlock = z.output<typeof journalBlock>;
export const journalBlockMarker = "journal:block:v1";

export function readJournalBlock(title: string | null | undefined, raw: unknown): JournalBlock | undefined {
  if (title !== journalBlockMarker) return;
  const doc = raw as { children?: { children?: { text?: unknown }[] }[] } | null;
  const text = doc?.children?.[0]?.children?.[0]?.text;
  if (typeof text !== "string" || text.length > 8192) return;
  try {
    return journalBlock.safeParse(JSON.parse(text)).data;
  } catch {
    return;
  }
}
