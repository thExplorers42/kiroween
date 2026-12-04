import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    // Old screens from the first version: links people saved still land somewhere sensible.
    return [
      { source: "/feed", destination: "/build", permanent: false },
      { source: "/consent", destination: "/build", permanent: false },
      { source: "/anatomy", destination: "/twin", permanent: false },
      { source: "/draft", destination: "/twin", permanent: false },
      { source: "/inbox", destination: "/twin", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Content-Type", value: "application/manifest+json" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
