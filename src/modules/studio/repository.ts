import { v7 as uuidv7 } from "uuid";
import { z } from "zod";

import type { GraphqlExecutor } from "@/modules/editorial/articles/article-repository";
import { journalBlockMarker, readJournalBlock } from "@/modules/editorial/articles/journal-block";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import { readConnection } from "@/shared/graphql/read-connection";
import { waitForEditorialRevision } from "@/modules/editorial/articles/article-revision";
import { draftEdition, draftListItem, studioId, studioImage, studioSection, StudioError, type DraftEdition, type StudioBlockInput, type StudioCommand, type StudioSection } from "./contracts";
import { parseStudioMarkdown } from "./markdown-import";
import { sectionRange } from "./section-range";
import { plainParagraphs, richTextPlainText } from "./rich-text";

const listFields = "id slug language title updatedAt publishedAt";
const fieldNames = z.array(z.object({ name: z.string() }));
const pageSize = 20;
const editionReceipt = z.object({ result: z.object({ id: studioId, updatedAt: draftEdition.shape.updatedAt }).nullable() });
const importReceipt = z.object({ result: z.object({
  id: studioId, updatedAt: draftEdition.shape.updatedAt,
  bodyBlocks: z.array(z.object({ id: studioId, __typename: z.string() })),
}) });
const cmsMutationBudget = 27_000;
const cmsBlockIds = "__typename ... on TextSection { id } ... on CodeBlock { id } ... on QuoteBlock { id } ... on TableBlock { id } ... on FigureBlock { id } ... on CalloutBlock { id }";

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
  async function blockData(block: StudioBlockInput): Promise<{ model: string; data: Record<string, unknown> }> {
    switch (block.kind) {
      case "figure": {
        const { asset } = z.object({ asset: z.object({ mimeType: z.string().nullable() }).nullable() }).parse(await execute(
          `query StudioImage($id: ID!) { asset(stage: PUBLISHED, where: { id: $id }) { mimeType } }`, { id: block.assetId }));
        if (!asset?.mimeType?.startsWith("image/")) throw new StudioError(422, "image_unavailable");
        return { model: "FigureBlock", data: { alt: block.alt, caption: block.caption, asset: { connect: [{ id: block.assetId }] } } };
      }
      case "quote": return { model: "QuoteBlock", data: { quote: block.quote, attribution: block.attribution } };
      case "code": return { model: "CodeBlock", data: { code: block.code, title: block.title, language: block.language } };
      case "heading": return { model: "TextSection", data: { anchorId: `section-${uuidv7()}`, heading: block.title,
        headingLevel: block.level, content: plainParagraphs("") } };
      case "table": return { model: "TableBlock", data: { caption: block.caption, data: block.data } };
      default: return { model: "CalloutBlock", data: { title: journalBlockMarker, content: plainParagraphs(JSON.stringify(block)) } };
    }
  }

  async function updateEdition(id: string, data: Record<string, unknown>) {
    const { result } = editionReceipt.parse(await execute(`mutation StudioUpdateEdition($id: ID!, $data: ArticleEditionUpdateInput!) {
      result: updateArticleEdition(where: { id: $id }, data: $data) { id updatedAt }
    }`, { id, data }));
    if (result?.id !== id) throw new StudioError(409, "revision_conflict");
    return result.updatedAt;
  }

  async function importEdition(draft: DraftEdition, markdown: string) {
    const { title, blocks } = parseStudioMarkdown(markdown, draft.bodyBlocks.length === 0 && draft.published.length === 0);
    if (draft.bodyBlocks.length + blocks.length > 50) throw new StudioError(422, "section_limit");
    const entries = await Promise.all(blocks.map(async (block) => {
      if (block.kind === "section") return { TextSection: { data: { anchorId: `section-${uuidv7()}`,
        heading: block.heading || null, headingLevel: block.level, content: block.content } } };
      const { model, data } = await blockData(block);
      return { [model]: { data } };
    }));
    const batches: (typeof entries)[] = [[]];
    let size = 0;
    for (const entry of entries) {
      const bytes = Buffer.byteLength(JSON.stringify(entry)) + 1;
      if (bytes > cmsMutationBudget) throw new StudioError(422, "markdown_block_limit");
      if (size + bytes > cmsMutationBudget) {
        batches.push([]);
        size = 0;
      }
      batches.at(-1)!.push(entry);
      size += bytes;
    }
    if (batches.length === 1) {
      try {
        return await updateEdition(draft.id, { bodyBlocks: { create: entries }, ...(title ? { title } : {}) });
      } catch (error) {
        if (error instanceof HygraphRequestError && ["permission", "request_limit", "schema", "validation"].includes(error.category)) throw error;
        throw new StudioError(409, "markdown_import_partial", { cause: error });
      }
    }

    let revision = draft.updatedAt;
    let known = draft.bodyBlocks.map(({ id, __typename }) => ({ id, __typename }));
    try {
      for (const [index, create] of batches.entries()) {
        const data = { bodyBlocks: { create }, ...(title && index === batches.length - 1 ? { title } : {}) };
        const { result } = importReceipt.parse(await execute(`mutation StudioImportBatch($id: ID!, $data: ArticleEditionUpdateInput!) {
          result: updateArticleEdition(where: { id: $id }, data: $data) { id updatedAt bodyBlocks(first: 100) { ${cmsBlockIds} } }
        }`, { id: draft.id, data }));
        if (result.id !== draft.id || result.bodyBlocks.length !== known.length + create.length ||
          known.some(({ id }, position) => result.bodyBlocks[position]?.id !== id)) throw new StudioError(409, "revision_conflict");
        revision = result.updatedAt;
        known = result.bodyBlocks;
      }
      return revision;
    } catch (error) {
      const rejected = error instanceof HygraphRequestError && ["permission", "request_limit", "schema", "validation"].includes(error.category);
      const added = known.slice(draft.bodyBlocks.length);
      if (rejected && !added.length) throw error;
      if (rejected) {
        // A known rejection did not write a batch. Only revert IDs acknowledged for this import.
        const current = await waitForEditorialRevision(() => get(draft.id), revision).catch(() => null);
        if (current?.updatedAt === revision && current.bodyBlocks.length === known.length &&
          known.every(({ id }, index) => current.bodyBlocks[index]?.id === id)) {
          const rollback = await updateEdition(draft.id, { bodyBlocks: { delete: added.map(({ id, __typename }) => ({ [__typename]: { id } })) } })
            .catch(() => null);
          if (rollback) throw new StudioError(422, "markdown_import_rolled_back", { cause: error });
        }
      }
      throw new StudioError(409, "markdown_import_partial", { cause: error });
    }
  }

  async function list({ stage, page, search }: {
    stage: "DRAFT" | "PUBLISHED"; page: number; search: string;
  }) {
    const data = z.object({
      articleEditions: z.array(draftListItem),
      articleEditionsConnection: z.object({ aggregate: z.object({ count: z.number().int().nonnegative() }) }),
    }).parse(await execute(`query StudioList($stage: Stage!, $skip: Int!, $first: Int!, $where: ArticleEditionWhereInput!) {
      articleEditions(stage: $stage, skip: $skip, first: $first, orderBy: ${stage === "PUBLISHED" ? "publishedAt_DESC" : "updatedAt_DESC"}, where: $where) { ${listFields} }
      articleEditionsConnection(stage: $stage, where: $where) { aggregate { count } }
    }`, { stage, skip: (page - 1) * pageSize, first: pageSize, where: {
      ...(search ? { _search: search } : {}),
    } }));
    return { entries: data.articleEditions, total: data.articleEditionsConnection.aggregate.count, pageSize };
  }

  async function calendar(start: string, end: string) {
    const entries = await readConnection(async (after) => {
      const response = await execute(`query StudioCalendar($where: ArticleEditionWhereInput!, $after: String) {
        entries: articleEditionsConnection(stage: PUBLISHED, where: $where, first: 50, after: $after, orderBy: id_ASC) {
          pageInfo { hasNextPage endCursor } edges { node { ${listFields} } }
        }
      }`, { after, where: { publishedAt_gte: start, publishedAt_lt: end } });
      return z.object({ entries: z.unknown() }).parse(response).entries;
    }, draftListItem);
    return entries.sort((a, b) => Date.parse(a.publishedAt ?? a.updatedAt) - Date.parse(b.publishedAt ?? b.updatedAt) || a.id.localeCompare(b.id));
  }

  async function calendarDrafts(start: string, end: string) {
    const node = draftListItem.extend({ published: z.array(z.object({ updatedAt: draftListItem.shape.updatedAt })).default([]) });
    const entries = await readConnection(async (after) => {
      const response = await execute(`query StudioCalendarDrafts($where: ArticleEditionWhereInput!, $after: String) {
        entries: articleEditionsConnection(stage: DRAFT, where: $where, first: 50, after: $after, orderBy: id_ASC) {
          pageInfo { hasNextPage endCursor } edges { node {
            ${listFields} published: documentInStages(stages: [PUBLISHED], includeCurrent: false) { updatedAt }
          } }
        }
      }`, { after, where: { updatedAt_gte: start, updatedAt_lt: end } });
      return z.object({ entries: z.unknown() }).parse(response).entries;
    }, node);
    return entries.filter((entry) => !entry.published[0] || Date.parse(entry.updatedAt) > Date.parse(entry.published[0].updatedAt));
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
        bodyBlocks(first: 100) {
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
    const structureChange = input.action === "insertBlock" || input.action === "importMarkdown" ||
      input.action === "editBlock" || input.action === "deleteBlock";
    const read = () => get(input.id, structureChange || Boolean(sections?.length));
    const draft = input.action === "unpublish" ? await read() : await waitForEditorialRevision(read, input.revision);
    if (!draft) throw new StudioError(404, "draft_missing");
    const expected = input.action === "unpublish" ? draft.published[0]?.updatedAt : draft.updatedAt;
    if (expected !== input.revision) throw new StudioError(409, "revision_conflict");
    if (input.action === "importMarkdown") return importEdition(draft, input.markdown);
    if (input.action === "deleteBlock") {
      const blocks = input.scope === "section" ? sectionRange(draft.bodyBlocks, input.blockId)
        : draft.bodyBlocks.filter(({ id }) => id === input.blockId);
      if (blocks.length !== input.expectedIds.length || blocks.some(({ id }, index) => id !== input.expectedIds[index])) {
        throw new StudioError(409, "revision_conflict");
      }
      return updateEdition(input.id, { bodyBlocks: { delete: blocks.map(({ id, __typename }) => ({ [__typename]: { id } })) } });
    }
    if (input.action === "editBlock") {
      const existing = draft.bodyBlocks.find(({ id }) => id === input.blockId);
      if (!existing) throw new StudioError(409, "section_read_only");
      if (input.block.kind === "heading" && existing.__typename === "TextSection") {
        return updateEdition(input.id, { bodyBlocks: { update: [{
          TextSection: { where: { id: existing.id }, data: { heading: input.block.title, headingLevel: input.block.level } },
        }] } });
      }
      if (input.block.kind === "figure" && existing.__typename === "FigureBlock" && existing.assets?.[0]?.id === input.block.assetId) {
        return updateEdition(input.id, { bodyBlocks: { update: [{
          FigureBlock: { where: { id: existing.id }, data: { alt: input.block.alt, caption: input.block.caption } },
        }] } });
      }
      if (input.block.kind === "figure" || input.block.kind === "heading") throw new StudioError(409, "section_read_only");
      const { model, data } = await blockData(input.block);
      if (existing.__typename !== model ||
        (model === "CalloutBlock" && readJournalBlock(existing.title, existing.content?.raw)?.kind !== input.block.kind)) {
        throw new StudioError(409, "section_read_only");
      }
      return updateEdition(input.id, { bodyBlocks: { update: [{ [model]: { where: { id: existing.id }, data } }] } });
    }
    if (input.action === "insertBlock") {
      if (draft.bodyBlocks.length + (input.splitAt ? 2 : 1) > 50) throw new StudioError(422, "section_limit");
      if (input.after && !draft.bodyBlocks.some(({ id }) => id === input.after)) throw new StudioError(409, "revision_conflict");
      const source = input.splitAt ? draft.bodyBlocks.find(({ id }) => id === input.after) : undefined;
      const text = source ? editableTextSection(source) : null;
      if (input.splitAt && (!text || input.splitAt >= text.content.children.length)) throw new StudioError(409, "section_read_only");
      const position = input.after ? { after: input.after } : undefined;
      const { model, data } = await blockData(input.block);
      const entry = { [model]: { position, data } };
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
      return updateEdition(input.id, { bodyBlocks });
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
      if (sections?.length) data.bodyBlocks = bodyChanges(draft, sections);
      return updateEdition(input.id, data);
    }

    if (draft.routeKey !== `${input.locale}/${input.slug}` || draft.language.toLowerCase() !== input.locale) {
      throw new StudioError(409, "route_mismatch");
    }
    if (input.action === "delete") {
      const { result } = z.object({ result: z.object({ id: studioId }).nullable() })
        .parse(await execute(`mutation StudioDelete($id: ID!) {
          result: deleteArticleEdition(where: { id: $id }) { id }
        }`, { id: input.id }));
      if (result?.id !== input.id) throw new StudioError(409, "revision_conflict");
      return draft.updatedAt;
    }
    // Keep publication explicit and prevent publishing an empty edition through this editor.
    if (input.action === "publish" && draft.bodyBlocks.length === 0) throw new StudioError(422, "body_required");
    const operation = input.action === "publish"
      ? "publishArticleEdition(where: { id: $id }, to: [PUBLISHED])"
      : "unpublishArticleEdition(where: { id: $id }, from: [PUBLISHED])";
    const { result } = editionReceipt.parse(await execute(`mutation StudioRelease($id: ID!) {
      result: ${operation} { id updatedAt }
    }`, { id: input.id }));
    if (result?.id !== input.id) throw new StudioError(409, "revision_conflict");
    return result.updatedAt;
  }

  async function library() {
    const id = studioId;
    const parent = z.object({ id }).nullish();
    const order = z.number().nullish();
    const node = z.object({ id, order });
    const titled = node.extend({ title: z.string() });
    const [series, volumes, parts, chapters, entries] = await Promise.all([
      published("series", "id name order", node.extend({ name: z.string() })),
      published("seriesVolumes", "id title order serie { id }", titled.extend({ serie: parent })),
      published("seriesParts", "id title order seriesVolume { id }", titled.extend({ seriesVolume: parent })),
      published("seriesChapters", "id title order seriesPart { id }", titled.extend({ seriesPart: parent })),
      published("articleEditions", `${listFields} order: seriesPosition seriesChapter { id }`, draftListItem.extend({ seriesChapter: parent, order })),
    ]);
    return { series, volumes, parts, chapters, entries };

    async function published<T extends { id: string; order?: number | null }>(collection: string, fields: string, schema: z.ZodType<T>) {
      const rows = await readConnection(async (after) => {
        const response = await execute(`query StudioLibrary($after: String) {
          records: ${collection}Connection(stage: PUBLISHED, orderBy: id_ASC, first: 50, after: $after) {
            pageInfo { hasNextPage endCursor } edges { node { ${fields} } }
          }
        }`, { after });
        return z.object({ records: z.unknown() }).parse(response).records;
      }, schema);
      return rows.sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id));
    }
  }

  return { list, get, create, mutate, library, bodyReady, images, calendar, calendarDrafts };
}
