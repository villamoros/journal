import { z } from "zod";
import { plainParagraphs, studioRichText } from "./rich-text";
import { journalBlocks } from "@/modules/editorial/articles/journal-block";

export const studioId = z.string().min(4).max(80).regex(/^[a-z0-9_-]+$/i);
export const markdownImportLimit = 150_000;
const locale = z.enum(["es", "en"]);
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const revision = z.iso.datetime({ offset: true });
const sectionFields = {
  anchorId: slug, heading: z.string().max(180), headingLevel: z.number().int().min(2).max(6),
};
export const studioSection = z.strictObject({ ...sectionFields, content: studioRichText });
const legacySection = z.strictObject({ ...sectionFields, text: z.string().max(12000) })
  .transform(({ text, ...section }) => ({ ...section, content: plainParagraphs(text) }));
export const studioSections = z.array(z.union([studioSection, legacySection.pipe(studioSection)])).max(20).refine((sections) =>
  new Set(sections.map(({ anchorId }) => anchorId)).size === sections.length, "Duplicate section");
export type StudioSection = z.output<typeof studioSection>;
export const codeLanguages = ["text", "typescript", "javascript", "python", "sql", "bash", "powershell", "json", "yaml", "html", "css", "java", "go", "rust", "ruby", "csharp", "cpp"] as const;
const tableCell = z.string().trim().max(500);
const tableData = z.strictObject({ headers: z.array(tableCell.min(1)).min(1).max(12),
  rows: z.array(z.array(tableCell).max(12)).min(1).max(30),
}).refine(({ headers, rows }) => rows.every((row) => row.length === headers.length));
export const studioBlockInput = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("figure"), assetId: studioId, alt: z.string().trim().min(1).max(260), caption: z.string().trim().max(500) }),
  z.strictObject({ kind: z.literal("quote"), quote: z.string().trim().min(1).max(4000), attribution: z.string().trim().max(260) }),
  z.strictObject({ kind: z.literal("code"), code: z.string().max(12000).refine((value) => Boolean(value.trim())), language: z.enum(codeLanguages), title: z.string().trim().max(180) }),
  z.strictObject({ kind: z.literal("heading"), title: z.string().trim().min(1).max(180), level: z.union([z.literal(2), z.literal(3)]) }),
  z.strictObject({ kind: z.literal("table"), caption: z.string().trim().max(500), data: tableData }),
  ...journalBlocks,
]);
export type StudioBlockInput = z.output<typeof studioBlockInput>;
export const studioImage = z.object({ id: studioId, url: z.url({ protocol: /^https$/ }), fileName: z.string() });
export type StudioImage = z.output<typeof studioImage>;
const fields = {
  title: z.string().trim().min(4).max(180),
  dek: z.string().trim().max(320),
  excerpt: z.string().trim().max(400),
  seoTitle: z.string().trim().max(100),
  seoDescription: z.string().trim().max(200),
};

export const studioCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), locale, slug, title: fields.title }),
  z.strictObject({ action: z.literal("save"), id: studioId, revision, ...fields, summary: z.string().trim().max(1000).optional(),
    sections: studioSections.optional() }),
  z.strictObject({ action: z.literal("insertBlock"), id: studioId, revision, after: studioId.optional(),
    splitAt: z.number().int().min(1).max(399).optional(), block: studioBlockInput }),
  z.strictObject({ action: z.literal("importMarkdown"), id: studioId, revision,
    operationId: z.uuid(), markdown: z.string().min(1).max(markdownImportLimit) }),
  z.strictObject({ action: z.literal("editBlock"), id: studioId, revision, blockId: studioId, block: studioBlockInput }),
  z.strictObject({ action: z.literal("deleteBlock"), id: studioId, revision, blockId: studioId,
    scope: z.enum(["block", "section"]), expectedIds: z.array(studioId).min(1).max(100) }),
  z.strictObject({ action: z.enum(["publish", "unpublish"]), id: studioId, revision, locale, slug }),
  z.strictObject({ action: z.literal("delete"), id: studioId, revision, locale, slug }),
]);

export const draftListItem = z.object({
  id: studioId, slug, language: z.string(), title: z.string(),
  updatedAt: revision, publishedAt: revision.nullish(),
});

export const draftEdition = draftListItem.extend({
  routeKey: z.string(),
  dek: z.string().nullish(), excerpt: z.string().nullish(),
  seoTitle: z.string().nullish(), seoDescription: z.string().nullish(),
  summary: z.object({ raw: z.unknown() }).nullish(),
  bodyBlocks: z.array(z.object({ __typename: z.string(), id: z.string(), heading: z.string().nullish(),
    anchorId: z.string().nullish(), headingLevel: z.number().nullish(), content: z.object({ raw: z.unknown() }).nullish(),
    assets: z.array(studioImage).optional(), alt: z.string().nullish(), caption: z.string().nullish(),
    quote: z.string().nullish(), attribution: z.string().nullish(), code: z.string().nullish(),
    language: z.string().nullish(), title: z.string().nullish(),
    data: z.unknown().optional(), accessibleSummary: z.string().nullish(),
  })).default([]),
  published: z.array(z.object({ updatedAt: revision, publishedAt: revision.nullish() })).default([]),
});

export type StudioCommand = z.output<typeof studioCommand>;
export type DraftListItem = z.output<typeof draftListItem>;
export type DraftEdition = z.output<typeof draftEdition>;

export class StudioError extends Error {
  constructor(readonly status: number, readonly code: string, options?: ErrorOptions) {
    super(code, options);
  }
}
