"use client";

import { usePathname } from "next/navigation";

export function JournalSkipLink() {
  const path = usePathname();
  const english = path === "/en" || path.startsWith("/en/");
  return <a className="journal-skip-link" href="#journal-main">{english ? "Skip to content" : "Saltar al contenido"}</a>;
}
