import assert from "node:assert/strict";
import test from "node:test";
import {
  INSTALL_DISMISS_KEY,
  dismissInstallBanner,
  isInstallDismissed,
  shouldShowInstallBanner,
  type InstallBannerStorage,
} from "../lib/install-banner.ts";

function memoryStorage(initial: Record<string, string> = {}): InstallBannerStorage & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

test("INSTALL_DISMISS_KEY uses the versioned session key and remembers dismissal", () => {
  assert.equal(INSTALL_DISMISS_KEY, "lexi-install-dismissed-v1");
  const storage = memoryStorage();
  assert.equal(isInstallDismissed(storage), false);

  assert.equal(dismissInstallBanner(storage), true);
  assert.equal(storage.data.get(INSTALL_DISMISS_KEY), "1");
  assert.equal(isInstallDismissed(storage), true);

  assert.equal(isInstallDismissed(memoryStorage({ [INSTALL_DISMISS_KEY]: "0" })), false);
  assert.equal(isInstallDismissed(memoryStorage({ [INSTALL_DISMISS_KEY]: "" })), false);
});

test("isInstallDismissed and dismissInstallBanner fall back to window.sessionStorage and survive storage exceptions", (t) => {
  assert.equal(isInstallDismissed(null), false);
  assert.equal(dismissInstallBanner(null), false);

  const throwingStorage: InstallBannerStorage = {
    getItem() { throw new DOMException("blocked", "SecurityError"); },
    setItem() { throw new DOMException("quota full", "QuotaExceededError"); },
  };
  assert.equal(isInstallDismissed(throwingStorage), false);
  assert.equal(dismissInstallBanner(throwingStorage), false);

  const session = memoryStorage();
  const prevWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  t.after(() => {
    if (prevWindow) Object.defineProperty(globalThis, "window", prevWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });

  Object.defineProperty(globalThis, "window", {
    value: { sessionStorage: session },
    configurable: true,
  });
  assert.equal(isInstallDismissed(), false);
  assert.equal(dismissInstallBanner(), true);
  assert.equal(isInstallDismissed(), true);

  Object.defineProperty(globalThis, "window", {
    value: {
      get sessionStorage(): Storage {
        throw new DOMException("restricted", "SecurityError");
      },
    },
    configurable: true,
  });
  assert.equal(isInstallDismissed(), false);
  assert.equal(dismissInstallBanner(), false);
});

test("shouldShowInstallBanner yields to session dismissal and higher-priority offline, reconnected, and update notices", () => {
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: false, update: false, offline: false, reconnected: false }),
    true,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: false, dismissed: false, update: false, offline: false, reconnected: false }),
    false,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: true, update: false, offline: false, reconnected: false }),
    false,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: false, update: false, offline: true, reconnected: false }),
    false,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: false, update: false, offline: false, reconnected: true }),
    false,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: false, update: true, offline: false, reconnected: false }),
    false,
  );
  assert.equal(
    shouldShowInstallBanner({ hasPrompt: true, dismissed: false, update: true, offline: true, reconnected: true }),
    false,
  );
});
