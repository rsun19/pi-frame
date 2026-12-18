import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server bundle that runs with plain `node server.js` on the Pi.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
