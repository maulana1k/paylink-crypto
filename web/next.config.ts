import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Two mutually exclusive modes:
//  - Production build (`next build`): static export to `out/`, which the Go
//    binary embeds and serves. Static export disables server features, so no
//    rewrites here.
//  - Development (`next dev`): no export; proxy `/api/*` to the Go server on
//    :8080 so the frontend at :3000 can call relative `/api` paths with hot
//    reload and never needs `out/` rebuilt.
const nextConfig: NextConfig = isDev
  ? {
      images: { unoptimized: true },
      async rewrites() {
        return [
          {
            source: "/api/:path*",
            destination: "http://localhost:8080/api/:path*",
          },
        ];
      },
    }
  : {
      output: "export",
      images: { unoptimized: true },
    };

export default nextConfig;
