"use client";

import { useEffect, useRef } from "react";

export function StudioSearch() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== "k" || event.isComposing) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return <form action="/admin/editorial" className="studio-search">
    <label htmlFor="studio-search">Buscar artículos <kbd>Ctrl / ⌘ + K</kbd></label>
    <div><input ref={input} id="studio-search" name="q" type="search" maxLength={100} aria-keyshortcuts="Control+K Meta+K" />
      <button type="submit" className="button secondary">Buscar</button></div>
  </form>;
}
