import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a phone on the same network open `next dev`, e.g. ALLOWED_DEV_ORIGINS=192.168.0.10
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean),
  serverExternalPackages: ["passkit-generator"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
