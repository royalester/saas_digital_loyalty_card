import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { brand } from "@/config/brand";
import { LangProvider } from "@/i18n/client";
import { getLang } from "@/i18n/server";
import "./globals.css";

const ui = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-ui" });

// Hidden from search engines until the public launch.
export const metadata: Metadata = { title: { default: brand.name, template: `%s | ${brand.name}` }, description: brand.tagline, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={ui.variable}>
      <body><LangProvider lang={lang}><ToastProvider>{children}</ToastProvider></LangProvider></body>
    </html>
  );
}
