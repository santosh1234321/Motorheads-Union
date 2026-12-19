import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads live pool data, so prerender caching is off for this demo.
  cacheComponents: false,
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
