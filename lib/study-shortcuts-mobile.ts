export const primaryNavItems = [
  { href: "/app", label: "首页", shortLabel: "首页" },
  { href: "/study", label: "背单词", shortLabel: "学习" },
  { href: "/wordbooks", label: "词书", shortLabel: "词书" },
  { href: "/stats", label: "统计", shortLabel: "统计" },
  { href: "/tools", label: "工具箱", shortLabel: "工具" },
] as const;

const toolTitles: Record<string, string> = {
  "/read": "沉浸阅读",
  "/listen": "磨耳朵",
  "/confusables": "易混词辨析",
  "/vocab-test": "词汇量测试",
  "/collection": "生词本",
  "/mistakes": "错题复习",
  "/reports": "学习报告",
  "/practice": "专项练习",
  "/ai-coach": "AI 私教",
  "/ai-practice": "AI 翻译",
};

function pageTitle(path: string, fallback?: string) {
  if (toolTitles[path]) return toolTitles[path];
  if (path.startsWith("/words/listen/")) return "听音默写";
  if (path.startsWith("/words/")) return "单词详情";
  if (path === "/account/check-export") return "检查导出文件";
  if (path === "/wordbooks/import") return "导入自建词表";
  if (path.endsWith("/edit")) return "编辑词书";
  if (path.startsWith("/wordbooks/starter/")) return "词书已升级";
  if (path.startsWith("/wordbooks/")) return "词书详情";
  if (path.startsWith("/study/")) return "单词练习";
  if (path === "/cloud-item") return "学习内容";
  return fallback ?? "账号与同步";
}

// Both navigation bars highlight the same parent, including for tool subpages.
export function workspaceNavigation(path: string) {
  const section = path.startsWith("/words/")
    ? "/wordbooks"
    : toolTitles[path] ? "/tools" : path;
  const current = primaryNavItems.find(({ href }) => section === href || section.startsWith(href + "/"));
  return { current, title: pageTitle(path, current?.label) };
}
