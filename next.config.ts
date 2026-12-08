import type { NextConfig } from "next";

/**
 * SAPOK COMMERCE — Next.js configuration.
 *
 * Cache Components is intentionally disabled: nearly every route in this
 * application is request-dependent (tenant resolution from the hostname,
 * per-realm sessions), so classic dynamic rendering is the clearer model.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client"],
  images: {
    formats: ["image/avif", "image/webp"],
    // Optimised variants are cached for 31 days; product images rarely change at the same URL.
    minimumCacheTTL: 2_678_400,
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
