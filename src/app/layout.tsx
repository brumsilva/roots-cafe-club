import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ROOTS | Clube do Café",
  description: "Junte cafés Roots e troque seus selos por um café padrão.",
  applicationName: "ROOTS Clube do Café",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "ROOTS Café Club" },
};

export const viewport: Viewport = { themeColor: "#54285f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt"><body>{children}</body></html>;
}
