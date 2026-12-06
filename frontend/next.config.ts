import type { NextConfig } from "next";
import { resolveBackendInternalUrl } from "./src/lib/backend-url";

const backendUrl = resolveBackendInternalUrl("http://localhost:5161");

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/be/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;

