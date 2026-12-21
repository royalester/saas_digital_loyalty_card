import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import "./globals.css";

const ui = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-ui" });

// Hidden from search engines until the public launch.
export const metadata: Metadata = { title: { default: brand.name, template: `%s | ${brand.name}` }, description: brand.tagline, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={ui.variable}><body>{children}</body></html>;
}
