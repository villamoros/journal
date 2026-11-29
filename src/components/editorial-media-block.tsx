import Image from "next/image";
import type { EditorialBlock } from "@/modules/editorial/articles/article-contract";

export function EditorialMediaBlock({ block }: { block: EditorialBlock }) {
  switch (block.__typename) {
    case "FigureBlock":
      return block.asset ? <figure className="editorial-figure">
        <Image src={block.asset.url} alt={block.alt ?? ""} width={900} height={500} unoptimized />
        {block.caption && <figcaption>{block.caption}</figcaption>}
      </figure> : null;
    case "CodeBlock":
      return <figure className="editorial-code">
        {(block.caption || (block.language && block.language !== "text")) &&
          <figcaption>{[block.caption, block.language === "text" ? null : block.language].filter(Boolean).join(" · ")}</figcaption>}
        <pre><code data-language={block.language || undefined}>{block.code}</code></pre>
      </figure>;
    case "QuoteBlock":
      return <blockquote>{block.quote}{block.attribution && <footer>— {block.attribution}</footer>}</blockquote>;
    default:
      return null;
  }
}
