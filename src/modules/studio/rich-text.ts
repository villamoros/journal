import type { JSONContent } from "@tiptap/react";
import { z } from "zod";
import { editorialLink } from "@/modules/editorial/links";

const leafSchema = z.strictObject({
  text: z.string().max(12000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  code: z.boolean().optional(),
});
const linkSchema = z.strictObject({
  type: z.literal("link"),
  href: z.string().max(2048).refine((value) => Boolean(editorialLink(value))),
  openInNewTab: z.boolean().optional(),
  children: z.array(leafSchema).min(1).max(180),
});
const paragraphSchema = z.strictObject({
  type: z.enum(["paragraph", "heading-two", "heading-three"]),
  children: z.array(z.union([leafSchema, linkSchema])).min(1).max(400),
});
const listParagraph = paragraphSchema.extend({ type: z.literal("list-item-child") });
type List = { type: "bulleted-list" | "numbered-list"; children: ListItem[] };
type ListItem = { type: "list-item"; children: (z.output<typeof listParagraph> | List)[] };
function listSchema(depth: number): z.ZodType<List, List> {
  const child = depth > 1 ? z.union([listParagraph, listSchema(depth - 1)]) : listParagraph;
  return z.strictObject({
    type: z.enum(["bulleted-list", "numbered-list"]),
    children: z.array(z.strictObject({ type: z.literal("list-item"), children: z.array(child).min(1).max(50) })).min(1).max(100),
  });
}
const list = listSchema(6);
export const studioRichText = z.strictObject({ children: z.array(z.union([paragraphSchema, list])).min(1).max(400) })
  .refine((value) => richTextPlainText(value).length <= 12000, "Section text is too long");
export type StudioRichText = z.output<typeof studioRichText>;
type Leaf = z.output<typeof leafSchema>;
type Inline = z.output<typeof paragraphSchema>["children"][number];

export function plainParagraphs(text: string): StudioRichText {
  return { children: text.split(/\r?\n/).map((line) => ({ type: "paragraph", children: [{ text: line }] })) };
}

type TextNode = { text: string } | { type?: string; children: readonly TextNode[] };

export function richTextPlainText(content: TextNode): string {
  if ("text" in content) return content.text;
  const joiner = !content.type || ["bulleted-list", "numbered-list", "list-item"].includes(content.type) ? "\n" : "";
  return content.children.map(richTextPlainText).join(joiner);
}

export function toEditorDocument(value: StudioRichText): JSONContent {
  function textNode(leaf: Leaf, link?: { href: string; openInNewTab?: boolean }): JSONContent[] {
    if (!leaf.text) return [];
    const marks = (["bold", "italic", "code"] as const).flatMap((type) => leaf[type] ? [{ type }] : []);
    return [{ type: "text", text: leaf.text, marks: link
      ? [...marks, { type: "link", attrs: { href: link.href, target: link.openInNewTab ? "_blank" : null } }] : marks }];
  }

  function blockNode(block: StudioRichText["children"][number] | ListItem["children"][number]): JSONContent {
    if (block.type === "bulleted-list" || block.type === "numbered-list") return {
      type: block.type === "bulleted-list" ? "bulletList" : "orderedList",
      content: block.children.map((item) => ({ type: "listItem", content: item.children.map(blockNode) })),
    };
    const heading = block.type === "heading-two" || block.type === "heading-three";
    return {
      type: heading ? "heading" : "paragraph",
      ...(heading && { attrs: { level: block.type === "heading-two" ? 2 : 3 } }),
      content: (block.children as Inline[]).flatMap((node) => "text" in node ? textNode(node) : node.children.flatMap((leaf) => textNode(leaf, node))),
    };
  }

  return { type: "doc", content: value.children.map(blockNode) };
}

export function fromEditorDocument(doc: JSONContent): StudioRichText {
  function inlineContent(block: JSONContent) {
    const children: Inline[] = [];
    for (const node of block.content ?? []) {
      if (typeof node.text !== "string") continue;
      const leaf: Leaf = { text: node.text };
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold" || mark.type === "italic" || mark.type === "code") leaf[mark.type] = true;
      }
      const link = node.marks?.find(({ type }) => type === "link");
      const href = editorialLink(link?.attrs?.href);
      if (!href) {
        children.push(leaf);
        continue;
      }
      const openInNewTab = link?.attrs?.target === "_blank";
      const previous = children.at(-1);
      if (previous && "href" in previous && previous.href === href && previous.openInNewTab === openInNewTab) previous.children.push(leaf);
      else children.push({ type: "link", href, openInNewTab, children: [leaf] });
    }
    return children.length ? children : [{ text: "" }];
  }
  function listContent(block: JSONContent): List {
    return {
      type: block.type === "orderedList" ? "numbered-list" : "bulleted-list",
      children: (block.content ?? []).map((item) => ({ type: "list-item",
        children: (item.content ?? []).map((child) => child.type === "orderedList" || child.type === "bulletList"
          ? listContent(child) : { type: "list-item-child", children: inlineContent(child) }),
      })),
    };
  }
  return { children: (doc.content ?? []).map((block) => {
    if (block.type === "orderedList" || block.type === "bulletList") return listContent(block);
    return {
      type: block.type === "heading" ? block.attrs?.level === 3 ? "heading-three" : "heading-two" : "paragraph",
      children: inlineContent(block),
    };
  }) };
}
