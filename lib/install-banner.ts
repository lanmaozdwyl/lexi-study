export const INSTALL_DISMISS_KEY = "lexi-install-dismissed-v1";

export type InstallBannerStorage = Pick<Storage, "getItem" | "setItem">;

export interface InstallBannerVisibility {
  hasPrompt: boolean;
  dismissed: boolean;
  update: boolean;
  offline: boolean;
  reconnected: boolean;
}

function defaultStorage(): InstallBannerStorage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function isInstallDismissed(storage?: InstallBannerStorage | null): boolean {
  const target = storage === undefined ? defaultStorage() : storage;
  if (!target) return false;
  try {
    return target.getItem(INSTALL_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissInstallBanner(storage?: InstallBannerStorage | null): boolean {
  const target = storage === undefined ? defaultStorage() : storage;
  if (!target) return false;
  try {
    target.setItem(INSTALL_DISMISS_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

export function shouldShowInstallBanner({
  hasPrompt,
  dismissed,
  update,
  offline,
  reconnected,
}: InstallBannerVisibility): boolean {
  return hasPrompt && !dismissed && !update && !offline && !reconnected;
}
