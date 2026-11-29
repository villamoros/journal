import { Fragment, type ReactNode } from "react";
import { editorialLink } from "@/modules/editorial/links";
export { editorialLink } from "@/modules/editorial/links";

const elements = {
  paragraph: "p",
  "bulleted-list": "ul", "numbered-list": "ol", "list-item": "li",
  "list-item-child": "div", "block-quote": "blockquote",
} as const;

function renderNode(value: unknown, depth: number, nestedHeadings: boolean): ReactNode {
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
    ? node.children.map((child, index) => <Fragment key={index}>{renderNode(child, depth + 1, nestedHeadings)}</Fragment>)
    : null;
  if (node.type === "link") {
    const href = editorialLink(node.href);
    return href ? <a href={href} target={node.openInNewTab === true ? "_blank" : undefined}
      rel={node.openInNewTab === true ? "noopener noreferrer" : undefined}>{children}</a> : children;
  }
  if (node.type === "horizontal-rule") return <hr />;
  if (node.type === "heading-two") return nestedHeadings ? <h3>{children}</h3> : <h2>{children}</h2>;
  if (node.type === "heading-three") return nestedHeadings ? <h4>{children}</h4> : <h3>{children}</h3>;
  if (typeof node.type === "string" && Object.hasOwn(elements, node.type)) {
    const Element = elements[node.type as keyof typeof elements];
    return <Element>{children}</Element>;
  }
  return children;
}

export function EditorialRichText({ raw, nestedHeadings = true }: { raw: unknown; nestedHeadings?: boolean }) {
  return <>{renderNode(raw, 0, nestedHeadings)}</>;
}
