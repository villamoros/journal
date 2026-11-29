"use client";

import { useState } from "react";

export function EditorialVideo({ source, title, english }: { source: string; title: string; english: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const provider = source.startsWith("https://player.vimeo.com/") ? "Vimeo" : "YouTube";
  return loaded ? <iframe className="editorial-video-frame" src={source} title={title}
    allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen
    sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" />
    : <button type="button" className="button secondary" onClick={() => setLoaded(true)}>
      {english ? "Load video from" : "Cargar vídeo desde"} {provider}
    </button>;
}
