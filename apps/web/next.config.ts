import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@telegram-harness/shared"],
};

export default nextConfig;
