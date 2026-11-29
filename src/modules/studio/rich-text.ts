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
const blockSchema = z.strictObject({
  type: z.enum(["paragraph", "heading-two", "heading-three"]),
  children: z.array(z.union([leafSchema, linkSchema])).min(1).max(400),
});
export const studioRichText = z.strictObject({ children: z.array(blockSchema).min(1).max(400) })
  .refine((value) => richTextPlainText(value).length <= 12000, "Section text is too long");
export type StudioRichText = z.output<typeof studioRichText>;
type Leaf = z.output<typeof leafSchema>;
type Inline = z.output<typeof blockSchema>["children"][number];

export function plainParagraphs(text: string): StudioRichText {
  return { children: text.split(/\r?\n/).map((line) => ({ type: "paragraph", children: [{ text: line }] })) };
}

export function richTextPlainText(content: { children: ReadonlyArray<{ children: readonly Inline[] }> }) {
  return content.children.map(({ children }) => children.map((node) =>
    "text" in node ? node.text : node.children.map(({ text }) => text).join("")).join("")).join("\n");
}

export function toEditorDocument(value: StudioRichText): JSONContent {
  function textNode(leaf: Leaf, link?: { href: string; openInNewTab?: boolean }): JSONContent[] {
    if (!leaf.text) return [];
    const marks = (["bold", "italic", "code"] as const).flatMap((type) => leaf[type] ? [{ type }] : []);
    return [{ type: "text", text: leaf.text, marks: link
      ? [...marks, { type: "link", attrs: { href: link.href, target: link.openInNewTab ? "_blank" : null } }] : marks }];
  }

  return { type: "doc", content: value.children.map((block) => ({
    type: block.type === "paragraph" ? "paragraph" : "heading",
    ...(block.type !== "paragraph" && { attrs: { level: block.type === "heading-two" ? 2 : 3 } }),
    content: block.children.flatMap((node) => "text" in node ? textNode(node) : node.children.flatMap((leaf) => textNode(leaf, node))),
  })) };
}

export function fromEditorDocument(doc: JSONContent): StudioRichText {
  return { children: (doc.content ?? []).map((block) => {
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
    return {
      type: block.type === "heading" ? block.attrs?.level === 3 ? "heading-three" : "heading-two" : "paragraph",
      children: children.length ? children : [{ text: "" }],
    };
  }) };
}
