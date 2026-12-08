import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["passkit-generator"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
