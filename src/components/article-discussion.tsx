"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Discussions = dynamic(() => import("./community-discussions").then((module) => module.CommunityDiscussions), { ssr: false });

export function ArticleDiscussion({ locale, slug }: { locale: "es" | "en"; slug: string }) {
  const region = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!region.current || visible || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setVisible(true); }, { rootMargin: "400px 0px" });
    observer.observe(region.current);
    return () => observer.disconnect();
  }, [visible]);
  return <div ref={region} id="comentarios">
    {visible ? <Discussions locale={locale} source={{ view: "article", slug }} /> :
      <button type="button" className="button secondary" onClick={() => setVisible(true)}>{locale === "es" ? "Ver comentarios" : "View comments"}</button>}
  </div>;
}
