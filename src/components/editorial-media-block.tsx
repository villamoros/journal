import { EditorialImage } from "./editorial-image";
import type { EditorialBlock } from "@/modules/editorial/articles/article-contract";
import { journalBlockMarker, readJournalBlock, videoEmbed } from "@/modules/editorial/articles/journal-block";
import { EditorialVideo } from "./editorial-video";
import { EditorialRichText } from "./editorial-rich-text";

export function EditorialMediaBlock({ block, anchor, english = false, preview = false }: {
  block: EditorialBlock; anchor?: string; english?: boolean; preview?: boolean;
}) {
  switch (block.__typename) {
    case "FigureBlock":
      return block.asset ? <figure className="editorial-figure">
        <EditorialImage src={block.asset.url} alt={block.alt ?? ""} width={900} height={500} />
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
    case "CalloutBlock": {
      const item = readJournalBlock(block.title, block.content?.raw);
      if (!item && block.title === journalBlockMarker) return null;
      if (!item) return <aside className="editorial-callout">{block.title && <strong>{block.title}</strong>}<EditorialRichText raw={block.content?.raw} /></aside>;
      if (item.kind === "video") {
        const source = videoEmbed(item.url);
        return <figure className="editorial-insert editorial-video">
          <figcaption>{item.title}</figcaption>
          {source && !preview && <EditorialVideo source={source} title={item.title} english={english} />}
          <a href={item.url} target="_blank" rel="noopener noreferrer">{english ? "Open original video" : "Abrir vídeo original"} ↗</a>
        </figure>;
      }
      if (item.kind === "newsletter") return <aside className="editorial-insert editorial-newsletter">
        <h2>{item.title}</h2>{item.description && <p>{item.description}</p>}
        <a className="button primary" href={item.url}>{english ? "Subscribe" : "Suscribirme"} ↗</a>
      </aside>;
      return <aside className="editorial-insert editorial-link-card">
        <strong><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} ↗</a></strong>
        {item.description && <p>{item.description}</p>}
        <small>{new URL(item.url).hostname}</small>
      </aside>;
    }
    case "TableBlock": {
      if (!block.data || typeof block.data !== "object") return null;
      const { headers, rows } = block.data as Record<string, unknown>;
      if (!Array.isArray(headers) || !headers.length || !headers.every((cell) => typeof cell === "string") || !Array.isArray(rows)) return null;
      const validRows = rows.filter((row): row is string[] => Array.isArray(row) && row.length === headers.length && row.every((cell) => typeof cell === "string"));
      return <div className="editorial-table">
        {block.accessibleSummary && <p id={anchor}>{block.accessibleSummary}</p>}
        <table aria-describedby={block.accessibleSummary ? anchor : undefined}>
          {block.caption && <caption>{block.caption}</caption>}
          <thead><tr>{headers.map((cell, index) => <th scope="col" key={index}>{cell}</th>)}</tr></thead>
          <tbody>{validRows.map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>;
    }
    default:
      return null;
  }
}
