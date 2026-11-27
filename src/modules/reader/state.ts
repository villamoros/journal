import { z } from "zod";

const articleSchema = z.object({
  id: z.string().min(1).max(128),
  locale: z.enum(["es", "en"]),
  slug: z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(400),
});

export type ReaderArticle = z.infer<typeof articleSchema>;

const entrySchema = articleSchema.extend({
  savedAt: z.number().int().nonnegative().optional(),
  progress: z.number().int().min(0).max(100),
  updatedAt: z.number().int().nonnegative(),
});

const preferencesSchema = z.object({
  trackReading: z.boolean(),
  showReadingTime: z.boolean(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

const MAX_ENTRIES = 250;
export const stateSchema = z.object({
  entries: z.array(entrySchema).max(MAX_ENTRIES),
  preferences: preferencesSchema,
});

export const readerCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("import"), state: stateSchema }),
  z.strictObject({ action: z.literal("article"), article: articleSchema,
    saved: z.boolean().optional(), progress: z.number().int().min(0).max(100).optional(), automatic: z.boolean().optional() }),
  z.strictObject({ action: z.literal("preference"), key: z.enum(["trackReading", "showReadingTime"]), value: z.boolean() }),
  z.strictObject({ action: z.literal("theme"), value: z.enum(["light", "dark", "system"]) }),
]);
export type ReaderCommand = z.output<typeof readerCommand>;

export type ReaderEntry = z.infer<typeof entrySchema>;
export type ReaderPreferences = z.infer<typeof preferencesSchema>;
export type ReaderState = z.infer<typeof stateSchema>;
export type ReaderSection = "library" | "progress" | "comments" | "preferences";

export const DEFAULT_READER_STATE: ReaderState = {
  entries: [],
  preferences: { trackReading: false, showReadingTime: true },
};

export const readerRoutes = {
  es: { library: "/es/mi-espacio/biblioteca", progress: "/es/mi-espacio/progreso", comments: "/es/mi-espacio/comentarios", preferences: "/es/mi-espacio/preferencias" },
  en: { library: "/en/my-space/library", progress: "/en/my-space/progress", comments: "/en/my-space/comments", preferences: "/en/my-space/preferences" },
} as const;

export function readerStorageKey(userId: string): string {
  return `villamoros-journal:reader:v1:${encodeURIComponent(userId)}`;
}

export function parseReaderState(raw: string | null): ReaderState {
  if (!raw) return DEFAULT_READER_STATE;
  const result = stateSchema.safeParse(JSON.parse(raw));
  if (!result.success) throw new Error("Unsupported reader data");
  return result.data;
}

export function readerArticleHref(article: ReaderArticle, resume = false): string {
  const href = `/${article.locale}/articulos/${article.slug}`;
  return resume ? `${href}?resume=1` : href;
}

export function updateReaderArticle(
  state: ReaderState,
  article: ReaderArticle,
  change: { saved?: boolean; progress?: number },
  now: number,
): ReaderState {
  const info = articleSchema.parse(article);
  const existing = state.entries.find(({ id }) => id === article.id);
  const currentProgress = existing?.progress ?? 0;
  const newProgress = change.progress === undefined ? currentProgress : Math.max(currentProgress, change.progress);
  const savedAt = change.saved === undefined ? existing?.savedAt : change.saved ? existing?.savedAt ?? now : undefined;
  if (currentProgress === newProgress && existing?.savedAt === savedAt) return state;

  const entry = entrySchema.parse({ ...info, savedAt, progress: newProgress, updatedAt: newProgress > currentProgress ? now : existing?.updatedAt ?? now });
  const entries = state.entries.filter(({ id }) => id !== article.id);
  if (entry.progress || entry.savedAt !== undefined) entries.push(entry);
  if (entries.length > MAX_ENTRIES) throw new Error("Reader storage limit reached");
  return { ...state, entries };
}
