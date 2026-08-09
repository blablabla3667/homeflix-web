import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    qualities: [75, 85],
    localPatterns: [
      { pathname: "/api/proxy-image-v2" },
      { pathname: "/homeflix-logo.png" },
    ],
  },
};

export default nextConfig;
