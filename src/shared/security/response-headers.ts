function clerkOrigin(publishableKey: string | undefined) {
  const encodedHost = publishableKey?.match(/^pk_(?:test|live)_([A-Za-z0-9_+/=-]+)$/)?.[1];
  if (!encodedHost) return "";
  const host = Buffer.from(encodedHost, "base64").toString("utf8");
  return /^(?:[a-z0-9-]+\.)+[a-z0-9-]+\$$/i.test(host) ? `https://${host.slice(0, -1)}` : "";
}

export function journalSecurityHeaders(env: NodeJS.ProcessEnv) {
  const development = env.NODE_ENV === "development";
  const frontend = clerkOrigin(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const challenges = "https://challenges.cloudflare.com https://*.protect.clerk.com";
  const scripts = ["'self'", "'unsafe-inline'", frontend, challenges, development && "'unsafe-eval'"];
  const connections = ["'self'", frontend, "https://*.protect.clerk.com:*", development && "ws:"];

  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    {
      key: env.JOURNAL_CSP_MODE === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
      value: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        `script-src ${scripts.filter(Boolean).join(" ")}`,
        "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        `connect-src ${connections.filter(Boolean).join(" ")}`,
        "worker-src 'self' blob:",
        `frame-src 'self' ${challenges} https://www.youtube-nocookie.com https://player.vimeo.com`,
      ].join("; "),
    },
  ];
}
