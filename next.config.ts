import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dtjlba0j1xvqa.cloudfront.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.amazonaws.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "castapi-production.up.railway.app",
        pathname: "/api/media/**",
      },
      {
        protocol: "https",
        hostname: "api.broadcast.africa",
        pathname: "/api/media/**",
      },
      {
        protocol: "https",
        hostname: "cast-api-zeta.vercel.app",
        pathname: "/api/media/**",
      },
    ],
  },
};

export default nextConfig;
