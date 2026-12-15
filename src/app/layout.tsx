import type { Metadata, Viewport } from "next";
import { DM_Sans, Titan_One } from "next/font/google";
import "./globals.css";

// Bramble's display face for the wordmark and headlines, and its text face for everything else.
const titan = Titan_One({ weight: "400", subsets: ["latin"], variable: "--font-titan", display: "swap" });
const dmSans = DM_Sans({ weight: ["400", "700"], subsets: ["latin", "latin-ext"], variable: "--font-dm", display: "swap" });

export const metadata: Metadata = {
  title: "Roots club card",
  description: "Collect a stamp with every coffee, açaí bowl or sandwich at Roots, and the next one’s on us.",
  applicationName: "Roots",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Roots" },
};

export const viewport: Viewport = { themeColor: "#fcf4e2", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-IE" className={`${titan.variable} ${dmSans.variable}`}><body>{children}</body></html>;
}
