"use client";

import { useState } from "react";

import type { ReaderArticle } from "@/modules/reader/state";
import { Download, Share } from "./icons";
import { SaveArticle } from "./reader-article-controls";

export function ArticleHeroActions({ article }: { article: ReaderArticle }) {
  const [feedback, setFeedback] = useState<"copied" | "error" | null>(null);
  const es = article.locale === "es";
  const share = es ? "Compartir" : "Share";

  async function shareArticle() {
    const data = { title: document.title, url: window.location.href };

    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(data.url);
      setFeedback("copied");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFeedback("error");
    }
  }

  return (
    <div className="article-hero-actions">
      <SaveArticle key={article.id} article={article} />
      <button type="button" onClick={shareArticle} aria-label={share}>
        <Share /> <span>{share}</span>
      </button>
      <output aria-live="polite">{feedback === "copied" ? es ? "Enlace copiado" : "Link copied" : feedback === "error" ? es ? "No se pudo compartir" : "Could not share" : ""}</output>
    </div>
  );
}

export function PrintArticleButton() {
  return (
    <button className="resource-button" type="button" onClick={() => window.print()}>
      <Download /> Descargar (PDF)
    </button>
  );
}
