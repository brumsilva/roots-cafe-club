import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a phone on the same network open `next dev`, e.g. ALLOWED_DEV_ORIGINS=192.168.0.10
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean),
  serverExternalPackages: ["passkit-generator"],
  experimental: {
    agentUpgrade: "security",
    // Offline banner in the customer app, and retrying navigations once the phone is back online.
    useOffline: true,
  },
};

export default nextConfig;
