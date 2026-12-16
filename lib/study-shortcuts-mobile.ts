export type ShortcutTier = "core" | "secondary";

export type StudyShortcutItem = {
  href: string;
  label: string;
  tier: ShortcutTier;
  prefetch?: false;
  fullWidth?: boolean;
};

export const MOBILE_BREAKPOINTS = {
  tablet: 820,
  compact: 640,
  narrow: 480,
} as const;

export const TARGET_TOUCH_MIN_HEIGHT_PX = 46;
export const PRIMARY_SHORTCUT_COUNT = 4;

export const STUDY_SHORTCUTS: readonly StudyShortcutItem[] = [
  { href: "/mistakes", label: "筛选错题与专项练习", tier: "core", prefetch: false },
  { href: "/stats#review", label: "本轮与后续到期词", tier: "core", prefetch: false },
  { href: "/collection", label: "生词本筛选练习", tier: "core" },
  { href: "/practice?scope=all", label: "专项练习", tier: "core" },
  { href: "/reports", label: "周报 · 按词书回看与两周对照", tier: "secondary" },
  { href: "/stats#spelling", label: "拼写记录与重练", tier: "secondary" },
  { href: "/wordbooks#offline", label: "离线准备与待同步明细", tier: "secondary" },
  { href: "/account/check-export", label: "检查与对照导出", tier: "secondary", prefetch: false },
  {
    href: "/wordbooks/import",
    label: "导入词书 · 先对照已有同形词",
    tier: "secondary",
    prefetch: false,
    fullWidth: true,
  },
];

export type ShortcutGroups = {
  core: readonly StudyShortcutItem[];
  secondary: readonly StudyShortcutItem[];
  all: readonly StudyShortcutItem[];
};

export function partitionStudyShortcuts(
  items: readonly StudyShortcutItem[] = STUDY_SHORTCUTS,
): ShortcutGroups {
  const core = items.filter((item) => item.tier === "core");
  const secondary = items.filter((item) => item.tier === "secondary");
  return { core, secondary, all: items };
}

export function getVisibleShortcuts(
  collapsed: boolean,
  isNarrowViewport = true,
  items: readonly StudyShortcutItem[] = STUDY_SHORTCUTS,
): readonly StudyShortcutItem[] {
  if (!isNarrowViewport || !collapsed) return items;
  return items.filter((item) => item.tier === "core");
}

export function isSecondaryShortcutCollapsed(
  tier: ShortcutTier,
  collapsed: boolean,
  isNarrowViewport = true,
): boolean {
  return isNarrowViewport && collapsed && tier === "secondary";
}

export function getShortcutsToggleState(
  collapsed: boolean,
  items: readonly StudyShortcutItem[] = STUDY_SHORTCUTS,
) {
  const secondaryCount = items.filter((item) => item.tier === "secondary").length;
  return {
    expanded: !collapsed,
    label: collapsed ? "展开次要入口" : "收起次要入口",
    hiddenCount: collapsed ? secondaryCount : 0,
  };
}

export function toggleShortcutsCollapsed(collapsed: boolean): boolean {
  return !collapsed;
}
