import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { EditorialMediaBlock } from "@/components/editorial-media-block";
import { EditorialRichText } from "@/components/editorial-rich-text";
import type { ArticleDetail } from "@/modules/editorial/articles/article-contract";
import { getEditorialArticleDetail, type GraphqlExecutor } from "@/modules/editorial/articles/article-repository";
import { createStudioRepository } from "./repository";

it("creates, imports, saves, previews, publishes and withdraws a mixed-format article", async () => {
  let writes = 0;
  const revision = () => new Date(Date.UTC(2026, 11, 1, 0, writes)).toISOString();
  const id = "edition123";
  let draft: Record<string, unknown> | null = null;
  let published: Record<string, unknown> | null = null;
  const asset = { id: "asset123", url: "https://assets.example.test/diagram.webp", fileName: "diagram.webp" };
  const bodyBlocks: Record<string, unknown>[] = [];
  const execute: GraphqlExecutor = async (query, variables) => {
    if (query.includes("StudioCreateShape")) return {
      language: { enumValues: [{ name: "es" }, { name: "en" }] },
      type: { enumValues: [{ name: "article" }] }, create: { inputFields: [] },
    };
    if (query.includes("StudioRouteExists")) return { articleEdition: draft };
    if (query.includes("mutation StudioCreate")) {
      draft = { ...(variables.data as object), id, updatedAt: revision(), bodyBlocks };
      return { result: { id } };
    }
    if (!draft) throw new Error("Expected a draft before reading or writing");
    if (query.includes("StudioEdition")) return { articleEdition: { ...draft, published: published ? [published] : [] } };
    if (query.includes("StudioImage")) return { asset: { mimeType: "image/webp" } };
    if (query.includes("mutation StudioUpdateEdition")) {
      const { bodyBlocks: changes, ...fields } = variables.data as {
        bodyBlocks?: { create: Record<string, { data: Record<string, unknown> }>[] };
      };
      for (const block of changes?.create ?? []) {
        const [kind, { data }] = Object.entries(block)[0];
        bodyBlocks.push({
          ...data, __typename: kind, id: `block-${bodyBlocks.length}`,
          ...(kind === "TextSection" && { content: { raw: data.content } }),
          ...(kind === "CodeBlock" && { caption: data.title }),
          ...(kind === "FigureBlock" && { asset: [asset], assets: [asset] }),
        });
      }
      writes++;
      Object.assign(draft, fields, { updatedAt: revision() });
      return { result: { id, updatedAt: revision() } };
    }
    if (query.includes("mutation StudioRelease")) {
      published = query.includes("unpublishArticleEdition") ? null : structuredClone(draft);
      return { result: { id, updatedAt: revision() } };
    }
    if (query.includes("EditorialArticleDetail")) {
      return { articleEdition: query.includes("stage: PUBLISHED") ? published : draft };
    }
    throw new Error("Unrecognized GraphQL operation");
  };
  const studio = createStudioRepository(execute);
  const slug = "modular-design";
  const locale = "en" as const;
  const schema = { fields: new Set(["bodyBlocks"]), locales: ["es_CO", "en"], languages: ["es", "en"],
    textSectionReady: true, groupEditions: false, codeCaption: "title" as const, codeLanguage: true };

  await expect(studio.create({ action: "create", locale, slug, title: "New draft" })).resolves.toBe(id);
  const imported = await studio.mutate({ action: "importMarkdown", id, revision: revision(), operationId: randomUUID(), markdown: [
    "# Modular design", "", "Read the [series](/en/series).", "", "```ts", "const n = 1;", "```", "",
    "```py", "print(2)", "```", "", "> Keep interfaces small.", "", "| Design | Result |", "| --- | --- |", "| Modular | Stable |",
  ].join("\n") });
  const withFigure = await studio.mutate({ action: "insertBlock", id, revision: imported,
    block: { kind: "figure", assetId: asset.id, alt: "Module boundaries", caption: "Diagram 1" } });
  const saved = await studio.mutate({ action: "save", id, revision: withFigure, title: "Modular design",
    dek: "A worked example", excerpt: "", seoTitle: "", seoDescription: "" });

  await expect(getEditorialArticleDetail(locale, slug, execute, schema)).resolves.toBeNull();
  const preview = await getEditorialArticleDetail(locale, slug, execute, schema, "DRAFT");
  expect(preview?.dek).toBe("A worked example");
  const html = renderBlocks(preview!, true);
  expect(html.match(/<pre><code/g)).toHaveLength(2);
  expect(html).toContain('data-language="typescript"');
  expect(html).toContain('data-language="python"');
  expect(html).toContain("<blockquote>Keep interfaces small.</blockquote>");
  expect(html).toContain("<td>Stable</td>");
  expect(html).toContain('href="/en/series"');
  expect(html).toContain('alt="Module boundaries"');

  await studio.mutate({ action: "publish", id, revision: saved, locale, slug });
  const visible = await getEditorialArticleDetail(locale, slug, execute, schema);
  expect(renderBlocks(visible!, false)).toBe(html);
  await studio.mutate({ action: "unpublish", id, revision: saved, locale, slug });
  await expect(getEditorialArticleDetail(locale, slug, execute, schema)).resolves.toBeNull();
  await expect(getEditorialArticleDetail(locale, slug, execute, schema, "DRAFT")).resolves.toEqual(preview);
});

function renderBlocks(article: ArticleDetail, preview: boolean) {
  return article.bodyBlocks.map((block) => block.__typename === "TextSection"
    ? renderToStaticMarkup(createElement(EditorialRichText, { raw: block.content?.raw }))
    : renderToStaticMarkup(createElement(EditorialMediaBlock, { block, preview }))).join("");
}
