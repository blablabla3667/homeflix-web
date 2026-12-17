import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    qualities: [75, 85],
    localPatterns: [
      { pathname: "/homeflix-logo.png" },
    ],
  },
};

export default nextConfig;
