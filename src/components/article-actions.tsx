"use client";

import { useState } from "react";

import { Bookmark, Download, More, Share } from "./icons";

export function ArticleHeroActions() {
  const [saved, setSaved] = useState(false);
  const [shared, setShared] = useState(false);

  async function shareArticle() {
    const data = { title: document.title, url: window.location.href };

    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(data.url);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      throw error;
    }

    setShared(true);
    window.setTimeout(() => setShared(false), 1800);
  }

  return (
    <div className="article-hero-actions">
      <button type="button" aria-pressed={saved} onClick={() => setSaved((value) => !value)}>
        <Bookmark /> <span>{saved ? "Guardado" : "Guardar"}</span>
      </button>
      <button type="button" onClick={shareArticle}>
        <Share /> <span>{shared ? "Enlace copiado" : "Compartir"}</span>
      </button>
      <button type="button" aria-label="Más opciones"><More /></button>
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
