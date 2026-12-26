import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";

// Where the browser may load from or send to: this app only (the API is reached
// through its /api proxy), plus the public API origin when NEXT_PUBLIC_API_URL
// names one (the wake-up call to a sleeping host). Scripts and styles keep
// 'unsafe-inline' because Next.js inlines its bootstrap scripts and the charts set
// inline styles; what the policy closes is any other origin, so injected markup
// can neither load outside code nor send data away. Development is left without
// it: the dev server needs eval and a websocket for hot reload.
const apiOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";
  } catch {
    return "";
  }
})();

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Security headers applied to every response (NIMBA-30).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy }] : []),
];

// The /api proxy itself lives in proxy.ts (Next.js 16 middleware), not here:
// rewrites() below is evaluated once at `next build` time and its resolved
// destination gets frozen into `.next/routes-manifest.json`, so a container's
// runtime BACKEND_ORIGIN would have no effect. Middleware runs per-request, so
// it can read the env var fresh every time.

const nextConfig: NextConfig = {
  // The Windows desktop server bundles the web app as a self-contained Node
  // server (.next/standalone); its build sets NEXT_OUTPUT=standalone. The
  // container build keeps the default output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

// Compiles the in-app help (content/aide) at build time.
const withMDX = createMDX();

export default withMDX(nextConfig);
