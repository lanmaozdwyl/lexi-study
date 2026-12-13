import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "词舟 · 语境单词学习",
    short_name: "词舟",
    description: "在语境里理解、主动回忆、及时复习。",
    start_url: "/app",
    display: "standalone",
    background_color: "#f7f8f5",
    theme_color: "#f7f8f5",
    lang: "zh-CN",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }],
  };
}
