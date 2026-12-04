import type { NextConfig } from "next";
import { journalSecurityHeaders } from "./src/shared/security/response-headers";
import { editorialRemoteImages } from "./src/shared/config/editorial-images";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [editorialRemoteImages], maximumRedirects: 0 },
  htmlLimitedBots: /.*/,
  async redirects() {
    return [{ source: "/", destination: "/es", permanent: true }];
  },
  async headers() {
    const noIndex = { key: "X-Robots-Tag", value: "noindex, nofollow" };
    return [
      { source: "/:path*", headers: [
        ...journalSecurityHeaders(process.env), ...(process.env.VERCEL_ENV === "preview" ? [noIndex] : []),
      ] },
      ...["/admin/:path*", "/es/mi-espacio/:path*", "/en/my-space/:path*", "/sign-in/:path*", "/sign-up/:path*", "/cuenta/:path*"]
        .map((source) => ({ source, headers: [noIndex] })),
    ];
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
