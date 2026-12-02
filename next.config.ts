import type { NextConfig } from "next";
import { journalSecurityHeaders } from "./src/shared/security/response-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: journalSecurityHeaders(process.env) }];
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
