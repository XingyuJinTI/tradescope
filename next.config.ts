import type { NextConfig } from "next";

// Fully static build: `npm run build` emits plain HTML/JS to `out/`,
// deployable to any static host (Vercel, Netlify, Cloudflare Pages, S3).
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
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
