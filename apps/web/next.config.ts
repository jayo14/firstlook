import type { NextConfig } from "next";

// Every page carries a per-request CSP nonce (src/proxy.ts), so pages render on
// request and cacheComponents stays off: there is no static shell to cache.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The optimiser may only resize the images that ship with the site.
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [{ pathname: "/_next/static/media/**", search: "" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
