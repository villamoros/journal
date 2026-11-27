import { Fragment, type ReactNode } from "react";

export function editorialLink(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  if (/^\/(?![/\\])[\w%/-]*(?:[?#][^\s]*)?$/.test(value) || /^#[\w-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    return;
  }
}

const elements = {
  paragraph: "p", "heading-two": "h3", "heading-three": "h4",
  "bulleted-list": "ul", "numbered-list": "ol", "list-item": "li",
  "list-item-child": "div", "block-quote": "blockquote",
} as const;

function renderNode(value: unknown, depth: number): ReactNode {
  if (!value || typeof value !== "object" || depth > 25) return null;
  const node = value as Record<string, unknown>;
  if (typeof node.text === "string") {
    let content: ReactNode = node.text;
    if (node.bold === true) content = <strong>{content}</strong>;
    if (node.italic === true) content = <em>{content}</em>;
    if (node.code === true) content = <code>{content}</code>;
    return content;
  }
  const children = Array.isArray(node.children)
    ? node.children.map((child, index) => <Fragment key={index}>{renderNode(child, depth + 1)}</Fragment>)
    : null;
  if (node.type === "link") {
    const href = editorialLink(node.href);
    return href ? <a href={href}>{children}</a> : children;
  }
  if (node.type === "horizontal-rule") return <hr />;
  if (typeof node.type === "string" && Object.hasOwn(elements, node.type)) {
    const Element = elements[node.type as keyof typeof elements];
    return <Element>{children}</Element>;
  }
  return children;
}

export function EditorialRichText({ raw }: { raw: unknown }) {
  return <>{renderNode(raw, 0)}</>;
}
