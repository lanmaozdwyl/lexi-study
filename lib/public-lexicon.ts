// Catalogs and full books may still be making progress after the ordinary 20s
// timeout. Keep an idle limit while reading it, and a separate hard deadline.
async function readCatalog(response: Response, controller: AbortController) {
  if (!response.body?.getReader) return response.json();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let received = 0;
  try {
    while (true) {
      const idle = setTimeout(() => controller.abort(), 20_000);
      try {
        const { value, done } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > 8 * 1024 * 1024) {
          controller.abort();
          throw new RangeError("词书大小异常。");
        }
        text += decoder.decode(value, { stream: true });
      } finally {
        clearTimeout(idle);
      }
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

// Only the separate offline tools bundle installs this reader. Once selected,
// a missing packet must never fall through to a network request.
let offlineReader: ((path: string) => Promise<unknown>) | undefined;
export function setOfflineLexiconReader(read: (path: string) => Promise<unknown>) {
  offlineReader = read;
}

/** A slow request must settle so the learner can retry without reloading.
 * Use HTTP freshness (not force-cache) for unversioned dictionary files. */
export async function fetchLexiconJson<T>(
  path: string,
  validate: (value: T) => boolean,
  message: string,
): Promise<T> {
  if (offlineReader) {
    const value = await offlineReader(path) as T;
    if (!value || !validate(value)) throw new Error(message);
    return value;
  }
  const index = path === "/catalog/membership.json";
  const catalog = index || path.startsWith("/catalog/books/") || path.startsWith("/study-v1/catalog/books/");
  // A single quiet retry for a dropped index connection. Never retry JSON,
  // validation or HTTP errors, or fan out retries across dictionary shards.
  const attempts = index ? 2 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), index ? 32_000 : catalog ? 60_000 : 20_000);
    const connect = catalog ? setTimeout(() => controller.abort(), index ? 16_000 : 25_000) : undefined;
    let reading = true;
    try {
      const response = await fetch(path, { signal: controller.signal, priority: catalog ? "high" : "auto" });
      clearTimeout(connect);
      if (!response.ok) break;
      const value = (catalog ? await readCatalog(response, controller) : await response.json()) as T;
      reading = false;
      if (!controller.signal.aborted && value && validate(value)) return value;
      break;
    } catch (error) {
      if (!reading || error instanceof RangeError || error instanceof SyntaxError ||
        (typeof navigator !== "undefined" && navigator.onLine === false)) break;
    } finally {
      clearTimeout(connect);
      clearTimeout(timeout);
    }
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
