import { z } from "zod";

export const studioId = z.string().min(4).max(80).regex(/^[a-z0-9_-]+$/i);
const locale = z.enum(["es", "en"]);
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const revision = z.iso.datetime({ offset: true });
export const studioSection = z.strictObject({
  anchorId: slug, heading: z.string().max(180), headingLevel: z.number().int().min(2).max(6),
  text: z.string().max(12000),
});
export const studioSections = z.array(studioSection).max(20).refine((sections) =>
  new Set(sections.map(({ anchorId }) => anchorId)).size === sections.length, "Duplicate section");
export type StudioSection = z.output<typeof studioSection>;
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
  })).default([]),
  published: z.array(z.object({ updatedAt: revision, publishedAt: revision.nullish() })).default([]),
});

export type StudioCommand = z.output<typeof studioCommand>;
export type DraftListItem = z.output<typeof draftListItem>;
export type DraftEdition = z.output<typeof draftEdition>;

export class StudioError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
