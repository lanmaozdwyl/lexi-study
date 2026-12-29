import { ACCESS_KEY, ACTIVE_KEY } from "../public/offline-store.js";

// A failed switch can leave both storage keys unchanged, or both absent.
// In either case the pair looks valid but does not match the live session.
let unconfirmed = false;

export function confirmLearningScope(accountId: string | null) {
  unconfirmed = storedScope() !== (accountId ? "account:" + accountId : "guest");
}

export function currentLearningScope(): string | null {
  return unconfirmed ? null : storedScope();
}

function storedScope(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    const id = storage.getItem(ACTIVE_KEY);
    const access = storage.getItem(ACCESS_KEY);
    if (!id && !access) return "guest";
    return id && id === access ? "account:" + id : null;
  } catch {
    return null;
  }
}
