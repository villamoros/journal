import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { EditorialRichText } from "@/components/editorial-rich-text";
import { journalBlockMarker, readJournalBlock, videoEmbed } from "@/modules/editorial/articles/journal-block";
import type { GraphqlExecutor } from "@/modules/editorial/articles/article-repository";
import { HygraphRequestError } from "@/shared/graphql/hygraph-error";
import { studioCommand } from "./contracts";
import { createStudioRepository, editableTextSection, plainSummary } from "./repository";
import { fromEditorDocument, plainParagraphs, toEditorDocument } from "./rich-text";

const revision = "2026-11-25T14:00:00.000Z";
const newer = "2026-11-25T14:03:00.000Z";
const draft = {
  id: "edition123", slug: "arquitectura", routeKey: "es/arquitectura", title: "Arquitectura", language: "es",
  updatedAt: revision, bodyBlocks: [{ __typename: "TextSection", id: "block123" }],
  published: [{ updatedAt: newer }],
};
const save = { action: "save", id: draft.id, revision, title: "Otra arquitectura", dek: "", excerpt: "", seoTitle: "", seoDescription: "" } as const;
const release = { id: draft.id, slug: draft.slug, locale: "es" } as const;
const importCommand = { action: "importMarkdown", id: draft.id, revision, operationId: "550e8400-e29b-41d4-a716-446655440000" } as const;

describe("Studio editorial repository", () => {
  it("deletes a section and its subordinate blocks while preserving the next section", async () => {
    const heading = { __typename: "TextSection", id: "inicio123", heading: "Introducción", headingLevel: 2 };
    const code = { __typename: "CodeBlock", id: "codigo123" };
    const subsection = { __typename: "TextSection", id: "detalle123", heading: "Detalle", headingLevel: 3 };
    const separator = { __typename: "QuoteBlock", id: "cita123" };
    const next = { __typename: "TextSection", id: "siguiente123", heading: "Conclusiones", headingLevel: 2 };
    const articleEdition = { ...draft, bodyBlocks: [heading, code, subsection, separator, next] };
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({ articleEdition }).mockResolvedValueOnce({ articleEdition })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } });
    const repo = createStudioRepository(execute);
    const command = { action: "deleteBlock", id: draft.id, revision, blockId: heading.id, scope: "section" } as const;
    await expect(repo.mutate({ ...command, expectedIds: [heading.id, next.id] })).rejects.toMatchObject({ code: "revision_conflict" });
    expect(execute).toHaveBeenCalledTimes(1);
    const removed = [heading, code, subsection, separator];
    await expect(repo.mutate({ ...command, expectedIds: removed.map(({ id }) => id) })).resolves.toBe(newer);
    expect(execute.mock.calls[2][1]).toEqual({ id: draft.id, data: { bodyBlocks: {
      delete: removed.map(({ id, __typename }) => ({ [__typename]: { id } })),
    } } });
  });

  it("imports multiple Markdown code fences as distinct blocks in the original order", async () => {
    const execute = vi.fn<GraphqlExecutor>()
      .mockResolvedValueOnce({ articleEdition: { ...draft, bodyBlocks: [], published: [] } })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } });
    const markdown = ["# Diseño modular", "", "```ts", "const n = 1;", "```", "", "Texto entre bloques.", "",
      "```py", "print(2)", "```"].join("\n");
    await expect(createStudioRepository(execute).mutate({ ...importCommand, markdown })).resolves.toBe(newer);
    expect(execute.mock.calls[1][1]).toMatchObject({ data: { title: "Diseño modular", bodyBlocks: { create: [
      { CodeBlock: { data: { language: "typescript", code: "const n = 1;" } } },
      { TextSection: { data: { content: plainParagraphs("Texto entre bloques.") } } },
      { CodeBlock: { data: { language: "python", code: "print(2)" } } },
    ] } } });
  });

  it("keeps Markdown batches below the CMS limit and rolls back only blocks acknowledged for a failed import", async () => {
    const markdown = Array.from({ length: 16 }, (_, index) =>
      `## Sección ${index + 1}\n\n${"Una frase con **negrita** y `código`. ".repeat(30)}`).join("\n\n");
    let added: { id: string; __typename: string }[] = [];
    const execute = vi.fn<GraphqlExecutor>(async (query, variables) => {
      if (query.includes("StudioImportBatch")) {
        expect(Buffer.byteLength(JSON.stringify({ query, variables }))).toBeLessThan(30_000);
        if (added.length) throw new HygraphRequestError("Rejected batch", "request_limit");
        const data = variables.data as { bodyBlocks: { create: unknown[] } };
        added = data.bodyBlocks.create.map((_, index) => ({ id: `added-${index}`, __typename: "TextSection" }));
        return { result: { id: draft.id, updatedAt: newer, bodyBlocks: [...draft.bodyBlocks, ...added] } };
      }
      if (query.includes("StudioUpdateEdition")) {
        expect(variables).toEqual({ id: draft.id, data: { bodyBlocks: { delete: added.map(({ id }) => ({ TextSection: { id } })) } } });
        return { result: { id: draft.id, updatedAt: newer } };
      }
      return { articleEdition: added.length ? { ...draft, updatedAt: newer, bodyBlocks: [...draft.bodyBlocks, ...added] } : draft };
    });
    await expect(createStudioRepository(execute).mutate({ ...importCommand, markdown }))
      .rejects.toMatchObject({ code: "markdown_import_rolled_back" });
    expect(execute.mock.calls.filter(([query]) => query.includes("StudioImportBatch"))).toHaveLength(2);
    expect(execute.mock.calls.at(-1)?.[0]).toContain("StudioUpdateEdition");
  });

  it("leaves acknowledged batches intact if the next batch might already have committed", async () => {
    const markdown = Array.from({ length: 16 }, (_, index) =>
      `## Sección ${index + 1}\n\n${"Una frase con **negrita** y `código`. ".repeat(30)}`).join("\n\n");
    let batch = 0;
    const execute = vi.fn<GraphqlExecutor>(async (query, variables) => {
      if (query.includes("StudioEdition")) return { articleEdition: draft };
      if (!query.includes("StudioImportBatch") || batch++) throw new HygraphRequestError("Unknown outcome", "timeout");
      const data = variables.data as { bodyBlocks: { create: unknown[] } };
      return { result: { id: draft.id, updatedAt: newer, bodyBlocks: [
        ...draft.bodyBlocks, ...data.bodyBlocks.create.map((_, index) => ({ id: `batch-${index}`, __typename: "TextSection" })),
      ] } };
    });
    await expect(createStudioRepository(execute).mutate({ ...importCommand, markdown }))
      .rejects.toMatchObject({ code: "markdown_import_partial" });
    expect(execute.mock.calls.filter(([query]) => query.includes("StudioImportBatch"))).toHaveLength(2);
    expect(execute.mock.calls.some(([query]) => query.includes("StudioUpdateEdition"))).toBe(false);
  });

  it("keeps both parts of a text section when inserting a newsletter between paragraphs", async () => {
    const source = { ...draft.bodyBlocks[0], anchorId: "seccion", heading: "Introducción",
      headingLevel: 2, content: { raw: plainParagraphs("Antes\nDespués") } };
    const execute = vi.fn<GraphqlExecutor>()
      .mockResolvedValueOnce({ articleEdition: { ...draft, bodyBlocks: [source] } })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } });
    const block = { kind: "newsletter", title: "Newsletter", description: "", url: "https://example.org/suscripciones" } as const;
    await expect(createStudioRepository(execute).mutate({
      action: "insertBlock", id: draft.id, revision, after: source.id, splitAt: 1, block,
    })).resolves.toBe(newer);
    expect(execute.mock.calls[1][1]).toMatchObject({ data: { bodyBlocks: {
      update: [{ TextSection: { where: { id: source.id }, data: { content: plainParagraphs("Antes") } } }],
      create: [
        { TextSection: { position: { after: source.id }, data: { content: plainParagraphs("Después") } } },
        { CalloutBlock: { position: { after: source.id }, data: { title: journalBlockMarker, content: plainParagraphs(JSON.stringify(block)) } } },
      ],
    } } });
    expect(readJournalBlock(journalBlockMarker, plainParagraphs(JSON.stringify(block)))).toEqual(block);
    expect(videoEmbed("https://youtu.be/aqz-KE-bpKQ")).toBe("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ");
    expect(videoEmbed("https://www.youtube.com.example.org/watch?v=aqz-KE-bpKQ")).toBeUndefined();
  });

  it("rejects a stale revision before sending a write", async () => {
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({ articleEdition: { ...draft, updatedAt: newer } });
    await expect(createStudioRepository(execute).mutate(save)).rejects.toMatchObject({ code: "revision_conflict" });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("preserves formatted summaries and updates simple summaries as rich text", async () => {
    const formatted = { children: [{ type: "paragraph", children: [{ text: "Texto", bold: true }] }] };
    expect(plainSummary(formatted)).toBe(null);
    const plain = { children: [{ type: "paragraph", children: [{ text: "Texto" }] }] };
    expect(plainSummary(plain)).toBe("Texto");
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({ articleEdition: { ...draft, summary: { raw: formatted } } })
      .mockResolvedValueOnce({ articleEdition: draft })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } });
    const repository = createStudioRepository(execute);
    await expect(repository.mutate({ ...save, summary: "Texto" })).rejects.toMatchObject({ code: "formatted_summary" });
    expect(execute).toHaveBeenCalledTimes(1);
    await expect(repository.mutate({ ...save, summary: "Texto" })).resolves.toBe(newer);
    expect(execute.mock.calls[2][1]).toMatchObject({ data: { summary: plain } });
  });

  it("checks language and targets the edition and stage selected for release", async () => {
    const result = { result: { id: draft.id, updatedAt: newer } };
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({ articleEdition: draft })
      .mockResolvedValueOnce({ articleEdition: draft }).mockResolvedValueOnce(result)
      .mockResolvedValueOnce({ articleEdition: draft }).mockResolvedValueOnce(result);
    const repository = createStudioRepository(execute);
    await expect(repository.mutate({ ...release, action: "publish", revision, locale: "en" })).rejects.toMatchObject({ code: "route_mismatch" });
    expect(execute).toHaveBeenCalledTimes(1);
    await repository.mutate({ ...release, action: "publish", revision });
    await repository.mutate({ ...release, action: "unpublish", revision: newer });
    expect(execute).toHaveBeenNthCalledWith(3, expect.stringContaining("publishArticleEdition(where: { id: $id }, to: [PUBLISHED])"), { id: draft.id });
    expect(execute).toHaveBeenNthCalledWith(5, expect.stringContaining("unpublishArticleEdition(where: { id: $id }, from: [PUBLISHED])"), { id: draft.id });
  });

  it("saves a new text section without replacing existing blocks", async () => {
    const shape = ["anchorId", "heading", "headingLevel", "content"].map((name) => ({ name }));
    const execute = vi.fn<GraphqlExecutor>()
      .mockResolvedValueOnce({ section: { fields: shape }, create: { inputFields: shape } })
      .mockResolvedValueOnce({ articleEdition: { ...draft, bodyBlocks: [{ id: "figure123", __typename: "FigureBlock" }] } })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } });
    const section = { anchorId: "section-550e8400-e29b-41d4-a716-446655440000", heading: "Introducción", headingLevel: 2, content: plainParagraphs("Primer párrafo.\nSegundo párrafo.") };
    await expect(createStudioRepository(execute).mutate({ ...save, sections: [section] })).resolves.toBe(newer);
    expect(execute.mock.calls[2][1]).toMatchObject({
      id: draft.id, data: { bodyBlocks: { create: [{ TextSection: { data: {
        anchorId: section.anchorId, heading: section.heading, headingLevel: 2,
        content: { children: [{ children: [{ text: "Primer párrafo." }] }, { children: [{ text: "Segundo párrafo." }] }] },
      } } }] } },
    });
    expect(execute.mock.calls[2][1]).not.toHaveProperty("data.bodyBlocks.delete");
  });

  it("refuses to send nested writes when Hygraph lacks text fields", async () => {
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValue({ section: { fields: [{ name: "id" }] }, create: { inputFields: [] } });
    const sections = [{ anchorId: "section-550e8400-e29b-41d4-a716-446655440000", heading: "Inicio", headingLevel: 2, content: plainParagraphs("Primer párrafo.") }];
    await expect(createStudioRepository(execute).mutate({ ...save, sections })).rejects.toMatchObject({ code: "body_schema_unavailable" });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("keeps headings, emphasis and links across saving, reopening and rendering", async () => {
    const shape = [ "anchorId", "heading", "headingLevel", "content" ].map((name) => ({ name }));
    const content = fromEditorDocument({ type: "doc", content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Diseño modular" }] },
      { type: "paragraph", content: [
        { type: "text", text: "Un ", marks: [{ type: "italic" }] },
        { type: "text", text: "ejemplo", marks: [{ type: "bold" }, { type: "link", attrs: { href: "/es/series" } }] },
      ] },
      { type: "paragraph" },
    ] });
    const block = { ...draft.bodyBlocks[0], anchorId: "seccion", heading: null, headingLevel: 2, content: { raw: content } };
    const execute = vi.fn<GraphqlExecutor>()
      .mockResolvedValueOnce({ section: { fields: shape }, create: { inputFields: shape } })
      .mockResolvedValueOnce({ articleEdition: { ...draft, bodyBlocks: [block] } })
      .mockResolvedValueOnce({ result: { id: draft.id, updatedAt: newer } })
      .mockResolvedValueOnce({ articleEdition: { ...draft, updatedAt: newer, bodyBlocks: [block] } });
    const repository = createStudioRepository(execute);
    const edit = { anchorId: block.anchorId, heading: "", headingLevel: 2, content };
    await expect(repository.mutate({ ...save, sections: [edit] })).resolves.toBe(newer);
    expect(execute.mock.calls[2][1]).toMatchObject({ data: { bodyBlocks: { update: [
      { TextSection: { where: { id: block.id }, data: { content } } },
    ] } } });
    const reopened = editableTextSection((await repository.get(draft.id, true))!.bodyBlocks[0]);
    expect(reopened?.content).toEqual(content);
    expect(fromEditorDocument(toEditorDocument(reopened!.content))).toEqual(content);
    const html = renderToStaticMarkup(createElement(EditorialRichText, { raw: reopened!.content, nestedHeadings: false }));
    expect(html).toContain("<h2>Diseño modular</h2>");
    expect(html).toContain('<em>Un </em><a href="/es/series"><strong>ejemplo</strong></a>');
  });

  it("reads an older plain draft and rejects unsupported or unsafe rich content", () => {
    const section = { anchorId: "seccion", heading: "", headingLevel: 2 };
    const legacy = studioCommand.parse({ ...save, sections: [{ ...section, text: "Texto anterior." }] });
    expect(legacy).toMatchObject({ sections: [{ content: plainParagraphs("Texto anterior.") }] });
    const link = { type: "link", href: "javascript:void(0)", children: [{ text: "enlace" }] };
    const content = { children: [{ type: "paragraph", children: [link] }] };
    expect(studioCommand.safeParse({ ...save, sections: [{ ...section, content }] }).success).toBe(false);
    expect(editableTextSection({ ...draft.bodyBlocks[0], anchorId: "seccion",
      content: { raw: { children: [{ type: "table", children: [] }] } } })).toBeNull();
  });

  it("rejects creation in a language the CMS does not support", async () => {
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({
      language: { enumValues: [{ name: "es" }] }, type: { enumValues: [{ name: "article" }] }, create: { inputFields: [] },
    });
    await expect(createStudioRepository(execute).create({ action: "create", locale: "en", slug: "modular", title: "Modular design" }))
      .rejects.toMatchObject({ code: "language_unavailable" });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("deletes only the confirmed edition and revision", async () => {
    const execute = vi.fn<GraphqlExecutor>().mockResolvedValueOnce({ articleEdition: draft })
      .mockResolvedValueOnce({ articleEdition: { ...draft, updatedAt: newer } })
      .mockResolvedValueOnce({ articleEdition: draft })
      .mockResolvedValueOnce({ result: { id: draft.id } });
    const repo = createStudioRepository(execute);
    await expect(repo.mutate({ ...release, action: "delete", revision, slug: "otra-edicion" })).rejects.toMatchObject({ code: "route_mismatch" });
    await expect(repo.mutate({ ...release, action: "delete", revision })).rejects.toMatchObject({ code: "revision_conflict" });
    expect(execute).toHaveBeenCalledTimes(2);
    await expect(repo.mutate({ ...release, action: "delete", revision })).resolves.toBe(revision);
    expect(execute).toHaveBeenNthCalledWith(4,
      expect.stringContaining("deleteArticleEdition(where: { id: $id })"),
      { id: draft.id });
  });
});
