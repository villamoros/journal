import type { MetadataRoute } from "next";
import { journalSiteUrl } from "@/shared/config/site-url";

export default function robots(): MetadataRoute.Robots {
  const origin = journalSiteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: origin ? new URL("/sitemap.xml", origin).href : undefined,
  };
}
