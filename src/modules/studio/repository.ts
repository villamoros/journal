import { v7 as uuidv7 } from "uuid";
import { z } from "zod";

import type { GraphqlExecutor } from "@/modules/editorial/articles/article-repository";
import { journalBlockMarker } from "@/modules/editorial/articles/journal-block";
import { waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { draftEdition, draftListItem, studioId, studioImage, studioSection, StudioError, type DraftEdition, type StudioCommand, type StudioSection } from "./contracts";
import { plainParagraphs, richTextPlainText } from "./rich-text";

const listFields = "id slug language title updatedAt publishedAt";
const fieldNames = z.array(z.object({ name: z.string() }));
const pageSize = 20;
const mutationResult = z.object({ result: z.object({ edges: z.array(z.object({ node: z.object({ id: z.string(), updatedAt: z.string() }) })) }) });

export function plainSummary(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || !("children" in raw) || !Array.isArray(raw.children)) return null;
  const lines: string[] = [];
  for (const node of raw.children) {
    if (!node || node.type !== "paragraph" || !Array.isArray(node.children) || node.children.length !== 1 ||
      Object.keys(node).some((key) => key !== "type" && key !== "children")) return null;
    const leaf = node.children[0];
    if (!leaf || typeof leaf.text !== "string" || Object.keys(leaf).some((key) => key !== "text")) return null;
    lines.push(leaf.text);
  }
  return lines.join("\n");
}

export function editableTextSection(block: DraftEdition["bodyBlocks"][number]): StudioSection | null {
  if (block.__typename !== "TextSection") return null;
  return studioSection.safeParse({
    anchorId: block.anchorId, heading: block.heading ?? "", headingLevel: block.headingLevel ?? 2,
    content: block.content ? block.content.raw : plainParagraphs(""),
  }).data ?? null;
}

function bodyChanges(draft: DraftEdition, sections: StudioSection[]) {
  const create = [];
  const update = [];
  for (const section of sections) {
    const matches = draft.bodyBlocks.filter((block) => block.anchorId === section.anchorId);
    const current = matches[0];
    if (!section.heading.trim() && !richTextPlainText(section.content).trim()) throw new StudioError(422, "section_empty");
    const data = { heading: section.heading.trim() || null, headingLevel: section.headingLevel, content: section.content };
    if (current) {
      if (matches.length !== 1 || !editableTextSection(current)) throw new StudioError(409, "section_read_only");
      update.push({ TextSection: { where: { id: current.id }, data } });
    } else {
      if (!/^section-[a-f0-9-]{36}$/.test(section.anchorId)) throw new StudioError(409, "section_read_only");
      create.push({ TextSection: { data: { anchorId: section.anchorId, ...data } } });
    }
  }
  if (draft.bodyBlocks.length + create.length > 50) throw new StudioError(422, "section_limit");
  return { ...(create.length && { create }), ...(update.length && { update }) };
}

export function createStudioRepository(execute: GraphqlExecutor) {
  async function list({ stage, page, search, publishedRange }: {
    stage: "DRAFT" | "PUBLISHED"; page: number; search: string; publishedRange?: { start: string; end: string };
  }) {
    const data = z.object({
      articleEditions: z.array(draftListItem),
      articleEditionsConnection: z.object({ aggregate: z.object({ count: z.number().int().nonnegative() }) }),
    }).parse(await execute(`query StudioList($stage: Stage!, $skip: Int!, $first: Int!, $where: ArticleEditionWhereInput!) {
      articleEditions(stage: $stage, skip: $skip, first: $first, orderBy: ${stage === "PUBLISHED" ? "publishedAt_DESC" : "updatedAt_DESC"}, where: $where) { ${listFields} }
      articleEditionsConnection(stage: $stage, where: $where) { aggregate { count } }
    }`, { stage, skip: (page - 1) * pageSize, first: publishedRange ? 100 : pageSize, where: {
      ...(search ? { _search: search } : {}),
      ...(publishedRange ? { publishedAt_gte: publishedRange.start, publishedAt_lt: publishedRange.end } : {}),
    } }));
    return { entries: data.articleEditions, total: data.articleEditionsConnection.aggregate.count, pageSize };
  }

  async function bodyReady() {
    const shape = z.object({
      section: z.object({ fields: fieldNames }).nullable(),
      create: z.object({ inputFields: fieldNames }).nullable(),
    }).parse(await execute(`query StudioBodySchema {
      section: __type(name: "TextSection") { fields { name } }
      create: __type(name: "TextSectionCreateInput") { inputFields { name } }
    }`, {}));
    return ["anchorId", "heading", "headingLevel", "content"].every((field) =>
      shape.section?.fields.some(({ name }) => name === field) && shape.create?.inputFields.some(({ name }) => name === field));
  }

  async function get(id: string, includeText = false) {
    return z.object({ articleEdition: draftEdition.nullable() }).parse(await execute(`query StudioEdition($id: ID!) {
      articleEdition(where: { id: $id }, stage: DRAFT) {
        ${listFields} routeKey dek excerpt seoTitle seoDescription summary { raw }
        bodyBlocks {
          __typename ... on TextSection { id ${includeText ? "anchorId heading headingLevel content { raw }" : ""} }
          ... on FigureBlock { id ${includeText ? "assets: asset { id url fileName } alt caption" : ""} }
          ... on CodeBlock { id ${includeText ? "code title language" : ""} }
          ... on QuoteBlock { id ${includeText ? "quote attribution" : ""} }
          ... on CalloutBlock { id ${includeText ? "title content { raw }" : ""} }
          ... on TableBlock { id ${includeText ? "caption accessibleSummary data" : ""} }
        }
        published: documentInStages(stages: [PUBLISHED], includeCurrent: false) { updatedAt publishedAt }
      }
    }`, { id })).articleEdition;
  }

  async function images(search: string) {
    return z.object({ assets: z.array(studioImage) }).parse(await execute(`query StudioImages($search: String!) {
      assets(stage: PUBLISHED, first: 30, orderBy: createdAt_DESC, where: { fileName_contains: $search, mimeType_starts_with: "image/" }) {
        id url fileName
      }
    }`, { search })).assets;
  }

  async function create(input: Extract<StudioCommand, { action: "create" }>) {
    const shape = z.object({
      language: z.object({ enumValues: fieldNames }),
      type: z.object({ enumValues: fieldNames }),
      create: z.object({ inputFields: z.array(z.object({ name: z.string(), type: z.object({ kind: z.string() }) })) }),
    }).parse(await execute(`query StudioCreateShape {
      language: __type(name: "Language") { enumValues { name } }
      type: __type(name: "ArticleType") { enumValues { name } }
      create: __type(name: "ArticleEditionCreateInput") { inputFields { name type { kind } } }
    }`, {}));
    const language = shape.language.enumValues.find(({ name }) => name.toLowerCase() === input.locale)?.name;
    const articleType = shape.type.enumValues.find(({ name }) => name.toLowerCase() === "article")?.name;
    if (!language) throw new StudioError(422, "language_unavailable");
    if (!articleType) throw new StudioError(422, "schema_requires_hygraph");
    const routeKey = `${input.locale}/${input.slug}`;
    const data = { editionId: uuidv7(), routeKey, slug: input.slug, title: input.title, language, articleType };
    if (shape.create.inputFields.some(({ name, type }) => type.kind === "NON_NULL" && !Object.hasOwn(data, name))) {
      throw new StudioError(422, "schema_requires_hygraph");
    }
    const existing = z.object({ articleEdition: z.object({ id: studioId }).nullable() }).parse(await execute(`query StudioRouteExists($routeKey: String!) {
      articleEdition(where: { routeKey: $routeKey }, stage: DRAFT) { id }
    }`, { routeKey }));
    if (existing.articleEdition) throw new StudioError(409, "route_exists");
    return z.object({ result: z.object({ id: studioId }) }).parse(await execute(`mutation StudioCreate($data: ArticleEditionCreateInput!) {
      result: createArticleEdition(data: $data) { id }
    }`, { data })).result.id;
  }

  async function mutate(input: Exclude<StudioCommand, { action: "create" }>) {
    const sections = input.action === "save" ? input.sections : undefined;
    if (sections?.length && !await bodyReady()) throw new StudioError(422, "body_schema_unavailable");
    const draft = input.action === "insertBlock"
      ? await waitForEditorialRevision(() => get(input.id, true), input.revision)
      : await get(input.id, Boolean(sections?.length));
    if (!draft && input.action === "insertBlock") throw new StudioError(409, "revision_conflict");
    if (!draft) throw new StudioError(404, "draft_missing");
    const expected = input.action === "unpublish" ? draft.published[0]?.updatedAt : draft.updatedAt;
    if (expected !== input.revision) throw new StudioError(409, "revision_conflict");
    const where = { id: input.id, updatedAt: input.revision };
    if (input.action === "insertBlock") {
      if (draft.bodyBlocks.length + (input.splitAt ? 2 : 1) > 50) throw new StudioError(422, "section_limit");
      if (input.after && !draft.bodyBlocks.some(({ id }) => id === input.after)) throw new StudioError(409, "revision_conflict");
      const source = input.splitAt ? draft.bodyBlocks.find(({ id }) => id === input.after) : undefined;
      const text = source ? editableTextSection(source) : null;
      if (input.splitAt && (!text || input.splitAt >= text.content.children.length)) throw new StudioError(409, "section_read_only");
      const block = input.block;
      const position = input.after ? { after: input.after } : undefined;
      let entry;
      if (block.kind === "figure") {
        const { asset } = z.object({ asset: z.object({ mimeType: z.string().nullable() }).nullable() }).parse(await execute(
          `query StudioImage($id: ID!) { asset(stage: PUBLISHED, where: { id: $id }) { mimeType } }`, { id: block.assetId }));
        if (!asset?.mimeType?.startsWith("image/")) throw new StudioError(422, "image_unavailable");
        entry = { FigureBlock: { position, data: { alt: block.alt, caption: block.caption, asset: { connect: [{ id: block.assetId }] } } } };
      } else if (block.kind === "quote") {
        entry = { QuoteBlock: { position, data: { quote: block.quote, attribution: block.attribution } } };
      } else if (block.kind === "code") {
        entry = { CodeBlock: { position, data: { code: block.code, title: block.title, language: block.language } } };
      } else if (block.kind === "heading") {
        entry = { TextSection: { position, data: { anchorId: `section-${uuidv7()}`, heading: block.title,
          headingLevel: block.level, content: plainParagraphs("") } } };
      } else if (block.kind === "table") {
        entry = { TableBlock: { position, data: { caption: block.caption, data: block.data } } };
      } else {
        entry = { CalloutBlock: { position, data: { title: journalBlockMarker, content: plainParagraphs(JSON.stringify(block)) } } };
      }
      const bodyBlocks: Record<string, unknown> = { create: [entry] };
      if (source && text && input.splitAt) {
        const before = { children: text.content.children.slice(0, input.splitAt) };
        const after = { children: text.content.children.slice(input.splitAt) };
        bodyBlocks.update = [{ TextSection: { where: { id: source.id }, data: { content: before } } }];
        // Both insert at the same anchor. The second insert goes immediately after the source.
        bodyBlocks.create = [
          { TextSection: { position, data: { anchorId: `section-${uuidv7()}`, headingLevel: 2, content: after } } },
          entry,
        ];
      }
      const result = await execute(`mutation StudioInsertBlock($id: ID!, $data: ArticleEditionUpdateInput!) {
        result: updateArticleEdition(where: { id: $id }, data: $data) { updatedAt }
      }`, { id: input.id, data: { bodyBlocks } });
      return z.object({ result: z.object({ updatedAt: draftEdition.shape.updatedAt }) }).parse(result).result.updatedAt;
    }
    if (input.action === "save") {
      const data: Record<string, unknown> = {
        title: input.title, dek: input.dek || null, excerpt: input.excerpt || null,
        seoTitle: input.seoTitle || null, seoDescription: input.seoDescription || null,
      };
      if (input.summary !== undefined) {
        if (draft.summary && plainSummary(draft.summary.raw) === null) throw new StudioError(422, "formatted_summary");
        data.summary = input.summary ? plainParagraphs(input.summary) : null;
      }
      if (sections?.length) {
        data.bodyBlocks = bodyChanges(draft, sections);
        const result = z.object({ result: z.object({ id: studioId, updatedAt: z.iso.datetime({ offset: true }) }) })
          .parse(await execute(`mutation StudioSaveBody($id: ID!, $data: ArticleEditionUpdateInput!) {
            result: updateArticleEdition(where: { id: $id }, data: $data) { id updatedAt }
          }`, { id: input.id, data })).result;
        return result.updatedAt;
      }
      const result = mutationResult.parse(await execute(`mutation StudioSave($where: ArticleEditionManyWhereInput!, $data: ArticleEditionUpdateManyInput!) {
        result: updateManyArticleEditionsConnection(where: $where, first: 1, data: $data) { edges { node { id updatedAt } } }
      }`, { where, data }));
      const updated = result.result.edges[0]?.node;
      if (!updated || updated.id !== input.id) throw new StudioError(409, "revision_conflict");
      return updated.updatedAt;
    }

    if (draft.routeKey !== `${input.locale}/${input.slug}` || draft.language.toLowerCase() !== input.locale) {
      throw new StudioError(409, "route_mismatch");
    }
    if (input.action === "delete") {
      const result = z.object({ result: z.object({ edges: z.array(z.object({ node: z.object({ id: studioId }) })) }) })
        .parse(await execute(`mutation StudioDelete($where: ArticleEditionManyWhereInput!) {
          result: deleteManyArticleEditionsConnection(where: $where, first: 1) { edges { node { id } } }
        }`, { where }));
      if (result.result.edges[0]?.node.id !== input.id) throw new StudioError(409, "revision_conflict");
      return draft.updatedAt;
    }
    // Keep publication explicit and prevent publishing an empty edition through this editor.
    if (input.action === "publish" && draft.bodyBlocks.length === 0) throw new StudioError(422, "body_required");
    const operation = input.action === "publish"
      ? "publishManyArticleEditionsConnection(where: $where, first: 1, from: DRAFT, to: [PUBLISHED])"
      : "unpublishManyArticleEditionsConnection(where: $where, first: 1, stage: PUBLISHED, from: [PUBLISHED])";
    const result = mutationResult.parse(await execute(`mutation StudioRelease($where: ArticleEditionManyWhereInput!) {
      result: ${operation} { edges { node { id updatedAt } } }
    }`, { where }));
    if (result.result.edges[0]?.node.id !== input.id) throw new StudioError(409, "revision_conflict");
    return result.result.edges[0].node.updatedAt;
  }

  async function library() {
    const id = studioId;
    const parent = z.object({ id }).nullish();
    const named = z.object({ id, title: z.string() });
    return z.object({
      series: z.array(z.object({ id, name: z.string() })),
      volumes: z.array(named.extend({ serie: parent })),
      parts: z.array(named.extend({ seriesVolume: parent })),
      chapters: z.array(named.extend({ seriesPart: parent })),
      entries: z.array(draftListItem.extend({ seriesChapter: parent })),
    }).parse(await execute(`query StudioLibrary {
      series(stage: PUBLISHED, first: 50, orderBy: order_ASC) { id name }
      volumes: seriesVolumes(stage: PUBLISHED, first: 50, orderBy: order_ASC) { id title serie { id } }
      parts: seriesParts(stage: PUBLISHED, first: 50, orderBy: order_ASC) { id title seriesVolume { id } }
      chapters: seriesChapters(stage: PUBLISHED, first: 50, orderBy: order_ASC) { id title seriesPart { id } }
      entries: articleEditions(stage: PUBLISHED, first: 50, orderBy: seriesPosition_ASC) { ${listFields} seriesChapter { id } }
    }`, {}));
  }

  return { list, get, create, mutate, library, bodyReady, images };
}
