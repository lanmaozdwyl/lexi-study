import type { Metadata, Viewport } from "next";
import { BrowserCompatNotice } from "@/components/browser-compat";
import { PwaRegister } from "@/components/pwa-register";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { CLOCK_INIT_SCRIPT } from "@/lib/day-night";
import "./globals.css";
import "./day-night.css";

export const metadata: Metadata = {
  title: "词舟 · 让单词在语境里留下来",
  description: "在语境里理解、主动回忆、及时复习，让词汇成为长期记忆。",
  applicationName: "词舟",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "词舟", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#fcf8ef",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script id="lexi-theme-init" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + "\n" + CLOCK_INIT_SCRIPT }} />
      </head>
      <body><BrowserCompatNotice />{children}<PwaRegister /></body>
    </html>
  );
}
