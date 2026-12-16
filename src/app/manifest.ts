import type { MetadataRoute } from "next";

/** Lets customers add Roots to their home screen: it opens straight into the card app, full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Roots club card",
    short_name: "Roots",
    description: "Your Roots stamps for coffee, açaí bowls and sandwiches.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4c6ce",
    theme_color: "#fcf4e2",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
