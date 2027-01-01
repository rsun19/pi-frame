import type { NextConfig } from "next";

/** The host phones use (from PUBLIC_URL), so the dev server also works when the QR code is scanned. */
function publicHost(): string[] {
  try {
    return [new URL(process.env.PUBLIC_URL ?? "").hostname];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  // A self-contained server bundle that runs with plain `node server.js` on the Pi.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Every corner of the dashboard has content (the QR code sits bottom-left), so keep the dev-only
  // indicator hidden while idle. Errors still pop up. Production builds never show it.
  devIndicators: false,
  allowedDevOrigins: publicHost(),
};

export default nextConfig;
