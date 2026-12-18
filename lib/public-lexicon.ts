// A full exam book may still be making progress after the ordinary 20s
// timeout. Keep an idle limit while reading it, and a separate hard deadline.
async function readBook(response: Response, controller: AbortController) {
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
          throw new Error("词书大小异常。");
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

/** A slow request must settle so the learner can retry without reloading.
 * Use HTTP freshness (not force-cache) for unversioned dictionary files. */
export async function fetchLexiconJson<T>(
  path: string,
  validate: (value: T) => boolean,
  message: string,
): Promise<T> {
  const controller = new AbortController();
  const isBook = path.startsWith("/catalog/books/");
  const timeout = setTimeout(() => controller.abort(), isBook ? 60_000 : 20_000);
  const connect = isBook ? setTimeout(() => controller.abort(), 25_000) : undefined;
  try {
    const response = await fetch(path, { signal: controller.signal, priority: isBook ? "high" : "auto" });
    clearTimeout(connect);
    if (response.ok) {
      const value = (isBook ? await readBook(response, controller) : await response.json()) as T;
      if (!controller.signal.aborted && value && validate(value)) return value;
    }
  } catch {
    // Do not expose transport errors, response bodies, or parse errors in the UI.
  } finally {
    clearTimeout(connect);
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
