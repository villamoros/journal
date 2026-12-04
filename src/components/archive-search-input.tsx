"use client";

import { useEffect, useRef } from "react";

export function ArchiveSearchInput({ label, value }: { label: string; value?: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (window.location.hash === "#buscar") input.current?.focus();
  }, []);
  return <input id="buscar" ref={input} name="q" defaultValue={value} placeholder={label} maxLength={100} />;
}
