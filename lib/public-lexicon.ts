/** A slow request must settle so the learner can retry without reloading.
 * Use HTTP freshness (not force-cache) for unversioned dictionary files. */
export async function fetchLexiconJson<T>(
  path: string,
  validate: (value: T) => boolean,
  message: string,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(path, { signal: controller.signal });
    if (response.ok) {
      const value = await response.json() as T;
      if (value && validate(value)) return value;
    }
  } catch {
    // Do not expose transport errors, response bodies, or parse errors in the UI.
  } finally {
    clearTimeout(timeout);
  }
  throw new Error(message);
}

/** Share active requests and successful data only. A network gap is not a missing word. */
export function cachedLexiconPart<T>(load: (key: string) => Promise<T>) {
  const cache = new Map<string, Promise<T>>();
  return function get(key: string): Promise<T> {
    const existing = cache.get(key);
    if (existing) return existing;
    const task = load(key).catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, task);
    return task;
  };
}
