import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Built to static files in out/ and served by the FastAPI backend.
  output: "export",
  trailingSlash: true,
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
