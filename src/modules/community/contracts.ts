import { z } from "zod";

export class CommunityError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

export const postKinds = ["conversation", "question", "idea", "resource"] as const;
const kind = z.enum(postKinds);
const locale = z.enum(["es", "en"]);
const id = z.uuid();
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const body = z.string().trim().min(3).max(4000);
const title = z.string().trim().min(4).max(120);
const tag = z.string().trim().min(1).max(24).regex(/^[\p{L}\p{N}+#.-]+$/u).transform((value) => value.normalize("NFC").toLowerCase());
const reason = z.string().trim().min(5).max(500);
const tags = z.array(tag).max(5).transform((values) => [...new Set(values)]);

export const communityQuery = z.discriminatedUnion("view", [
  z.object({ view: z.literal("feed"), locale, kind: kind.optional(), tag: tag.optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }),
  z.object({ view: z.literal("thread"), id, page: z.coerce.number().int().min(1).max(1000).default(1) }),
  z.object({ view: z.literal("article"), locale, slug, page: z.coerce.number().int().min(1).max(1000).default(1) }),
  z.object({ view: z.literal("mine"), page: z.coerce.number().int().min(1).max(1000).default(1) }),
  z.object({ view: z.literal("moderation"), page: z.coerce.number().int().min(1).max(1000).default(1) }),
]);

export const communityCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("publish"), locale, kind, title, body, tags }),
  z.strictObject({ action: z.literal("reply"), threadId: id, body }),
  z.strictObject({ action: z.literal("comment"), locale, slug, body }),
  z.strictObject({ action: z.literal("edit"), id, title: title.optional(), body }),
  z.strictObject({ action: z.literal("remove"), id }),
  z.strictObject({ action: z.literal("report"), id, reason }),
  z.strictObject({ action: z.literal("moderate"), id, decision: z.enum(["hide", "restore", "dismiss"]), reason }),
]);

export type CommunityQuery = z.output<typeof communityQuery>;
export type CommunityCommand = z.output<typeof communityCommand>;
export type CommunityCommandInput = z.input<typeof communityCommand>;
export type PostKind = (typeof postKinds)[number];
export type CommunityLocale = z.output<typeof locale>;

export type CommunityEntry = {
  id: string;
  kind: PostKind | "reply" | "comment";
  locale: CommunityLocale;
  title: string | null;
  body: string;
  authorName: string;
  tags: string[];
  createdAt: number;
  editedAt: number | null;
  articleSlug: string | null;
  replyCount: number;
  canEdit: boolean;
  canRemove: boolean;
  canReport: boolean;
};

export type ModerationItem = {
  entry: Pick<CommunityEntry, "id" | "title" | "body" | "authorName">;
  status: "visible" | "hidden";
  reports: { reason: string; createdAt: number }[];
};

export const editWindowMs = 15 * 60_000;
