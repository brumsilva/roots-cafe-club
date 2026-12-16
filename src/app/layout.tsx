import type { Metadata, Viewport } from "next";
import { DM_Sans, Patrick_Hand, Titan_One } from "next/font/google";
import "./globals.css";

// Bramble's display face for the wordmark and headlines, and its text face for everything else.
const titan = Titan_One({ weight: "400", subsets: ["latin"], variable: "--font-titan", display: "swap" });
const dmSans = DM_Sans({ weight: ["400", "700"], subsets: ["latin", "latin-ext"], variable: "--font-dm", display: "swap" });
// The handwritten line under the welcome lockup ("A break that grows on you").
const hand = Patrick_Hand({ weight: "400", subsets: ["latin"], variable: "--font-patrick", display: "swap" });

// iPhone launch images for the home-screen app, made by scripts/generate-app-icons.ts.
const SPLASH: Array<[number, number, number]> = [[440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2]];

export const metadata: Metadata = {
  title: "Roots club card",
  description: "Collect a stamp with every coffee, açaí bowl or sandwich at Roots, and the next one’s on us.",
  applicationName: "Roots",
  appleWebApp: {
    capable: true, statusBarStyle: "default", title: "Roots",
    startupImage: SPLASH.map(([width, height, ratio]) => ({
      url: `/splash/${width}x${height}@${ratio}x.png`,
      media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
};

// viewport-fit=cover lets the app run edge to edge on iPhone; the tab bar pads itself by the safe area.
export const viewport: Viewport = { themeColor: "#fcf4e2", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-IE" className={`${titan.variable} ${dmSans.variable} ${hand.variable}`}><body>{children}</body></html>;
}
