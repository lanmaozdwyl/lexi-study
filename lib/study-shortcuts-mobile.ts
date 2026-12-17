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
  { href: "/vocab-test", label: "2 分钟测词汇量", tier: "core" },
  { href: "/wordbooks", label: "切换阶段词书", tier: "core" },
  { href: "/collection", label: "生词本复习", tier: "core" },
  { href: "/mistakes", label: "错题集中巩固", tier: "core", prefetch: false },
  { href: "/practice?scope=all", label: "多种题型专项", tier: "secondary" },
  { href: "/reports", label: "每周学习报告", tier: "secondary" },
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
    label: collapsed ? "展开更多入口" : "收起次要入口",
    hiddenCount: collapsed ? secondaryCount : 0,
  };
}

export function toggleShortcutsCollapsed(collapsed: boolean): boolean {
  return !collapsed;
}
