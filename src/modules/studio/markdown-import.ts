import type { JSONContent } from "@tiptap/react";
import { marked, type Token, type Tokens } from "marked";
import { editorialLink } from "@/modules/editorial/links";
import { codeLanguages, studioBlockInput, StudioError, type StudioBlockInput } from "./contracts";
import { fromEditorDocument, richTextPlainText, studioRichText, type StudioRichText } from "./rich-text";

type ImportedBlock = StudioBlockInput | { kind: "section"; heading: string; level: 2 | 3; content: StudioRichText };

function inline(tokens: Token[], marks: NonNullable<JSONContent["marks"]> = []): JSONContent[] {
  return tokens.flatMap((token): JSONContent[] => {
    const t = token as Tokens.Generic;
    if (t.type === "strong" || t.type === "em") {
      return inline(t.tokens ?? [], [...marks, { type: t.type === "strong" ? "bold" : "italic" }]);
    }
    if (t.type === "codespan") return [{ type: "text", text: t.text, marks: [{ type: "code" }] }];
    if (t.type === "br") return [{ type: "text", text: " ", marks }];
    if (t.type === "link" || t.type === "image") {
      const href = editorialLink(t.href);
      const link = href ? [...marks, { type: "link", attrs: { href } }] : marks;
      if (t.type === "link") return inline(t.tokens ?? [], link);
      return [{ type: "text", text: t.text || t.href || "Imagen", marks: link }];
    }
    if (t.tokens?.length) return inline(t.tokens, marks);
    const text = typeof t.text === "string" ? t.text : t.raw;
    return text ? [{ type: "text", text, marks }] : [];
  });
}

function paragraph(token: Tokens.Generic): JSONContent {
  return { type: "paragraph", content: inline(token.tokens ?? [token]) };
}

function listNode(list: Tokens.List): JSONContent {
  return { type: list.ordered ? "orderedList" : "bulletList", content: list.items.map((item) => {
    const content = item.tokens.filter(({ type }) => type !== "space").map((token) => token.type === "list"
      ? listNode(token as Tokens.List) : paragraph(token as Tokens.Generic));
    if (!content.length || content[0].type !== "paragraph") content.unshift({ type: "paragraph" });
    if (item.task) {
      content[0].content ??= [];
      content[0].content.unshift({ type: "text", text: item.checked ? "☑ " : "☐ " });
    }
    return { type: "listItem", content };
  }) };
}

function plain(tokens: Token[]) {
  return inline(tokens).map(({ text }) => text).join("");
}

export function parseStudioMarkdown(markdown: string, useTitle: boolean) {
  const tokens = marked.lexer(markdown.replace(/^\uFEFF/, ""), { gfm: true });
  const blocks: ImportedBlock[] = [];
  let pending: JSONContent[] = [];
  let heading = "";
  let level: 2 | 3 = 2;
  let title: string | undefined;

  function flush() {
    if (!heading && !pending.length) return;
    const raw = fromEditorDocument({ type: "doc", content: pending.length ? pending : [{ type: "paragraph" }] });
    const content = studioRichText.safeParse(raw);
    if (!content.success || heading.length > 180) throw new StudioError(422, "markdown_section_limit");
    if (heading || richTextPlainText(content.data).trim()) blocks.push({ kind: "section", heading, level, content: content.data });
    heading = "";
    pending = [];
  }

  function add(input: unknown) {
    flush();
    const result = studioBlockInput.safeParse(input);
    if (!result.success) throw new StudioError(422, "markdown_block_limit");
    blocks.push(result.data);
  }

  for (const token of tokens) {
    if (token.type === "space" || token.type === "def") continue;
    switch (token.type) {
      case "heading": {
        const node = token as Tokens.Heading;
        const label = plain(node.tokens).trim();
        if (useTitle && node.depth === 1 && !title && !heading && !pending.length && !blocks.length && label.length >= 4 && label.length <= 180) {
          title = label;
          break;
        }
        flush();
        heading = label;
        level = node.depth <= 2 ? 2 : 3;
        break;
      }
      case "code": {
        const node = token as Tokens.Code;
        const language = node.lang?.trim().split(/\s+/)[0]?.toLowerCase() || "text";
        const aliases: Record<string, string> = { js: "javascript", ts: "typescript", py: "python", sh: "bash", shell: "bash", cs: "csharp", "c++": "cpp", yml: "yaml" };
        const normalized = aliases[language] ?? language;
        const supported = codeLanguages.find((item) => item === normalized);
        if (node.text.trim()) add({ kind: "code", code: node.text, language: supported ?? "text", title: supported ? "" : language });
        else pending.push(paragraph({ type: "text", raw: token.raw, text: token.raw }));
        break;
      }
      case "blockquote": {
        const node = token as Tokens.Blockquote;
        add({ kind: "quote", quote: node.text, attribution: "" });
        break;
      }
      case "table": {
        const node = token as Tokens.Table;
        add({ kind: "table", caption: "", data: { headers: node.header.map(({ tokens }) => plain(tokens)),
          rows: node.rows.map((row) => row.map(({ tokens }) => plain(tokens))) } });
        break;
      }
      case "list":
        pending.push(listNode(token as Tokens.List));
        break;
      case "hr":
        pending.push({ type: "paragraph", content: [{ type: "text", text: "—" }] });
        break;
      default:
        pending.push(paragraph(token as Tokens.Generic));
    }
  }
  flush();
  if (!blocks.length) throw new StudioError(422, "markdown_empty");
  return { title, blocks };
}
