import type { NextConfig } from "next";

// This hub is an authenticated, data-driven internal portal: every page depends
// on the signed-in user and on live review/approval data, so pages render on
// request rather than through Cache Components prerendering.
const nextConfig: NextConfig = {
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
