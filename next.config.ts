import type { NextConfig } from "next";
import { getIndexableOrigin } from "./src/lib/site-seo";

const nextConfig: NextConfig = {
  // Never advertise runtime details through response headers.
  poweredByHeader: false,
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-DNS-Prefetch-Control", value: "off" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=()" },
      // Next.js relies on inline hydration scripts. Restrict external scripts
      // to our origin, disallow inline HTML event handlers, and keep a safe
      // upgrade path to nonce-based CSP after Cache Components validation.
      { key: "Content-Security-Policy", value: [
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""),
        "script-src-attr 'none'",
      ].join("; ") },
    ];
    if (process.env.BETTER_AUTH_URL?.startsWith("https://")) {
      securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
    }
    const noIndexHeaders = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    if (!getIndexableOrigin()) securityHeaders.push(...noIndexHeaders);
    const privateHeaders = [{ key: "Cache-Control", value: "private, no-store, max-age=0" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: privateHeaders },
      { source: "/account/:path*", headers: [...privateHeaders, ...noIndexHeaders] },
      { source: "/admin/:path*", headers: [...privateHeaders, ...noIndexHeaders] },
      { source: "/checkout", headers: noIndexHeaders },
      { source: "/menu-demo", headers: noIndexHeaders },
      { source: "/molecules-demo", headers: noIndexHeaders },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    localPatterns: [
      { pathname: "/**", search: "" },
      { pathname: "/home/images/icons/**" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
