const MAX_PER_CALL = 100;
// The links live for an hour. Renew them well before that.
const KEEP_MS = 45 * 60_000;

type Waiting = { resolve: (url: string) => void; reject: (error: Error) => void };

/**
 * Collects every preview that is asked for at the same moment into one request, and reuses
 * links that are still valid. Before this, a page with 24 pictures made 24 calls in a row.
 */
export function createPreviewLoader(request: typeof fetch = (...args) => fetch(...args), now = () => Date.now()) {
  const known = new Map<string, { url: string; until: number }>();
  const waiting = new Map<string, Waiting[]>();

  async function send(paths: string[]) {
    const batch = new Map(paths.map((path) => [path, waiting.get(path) ?? []]));
    paths.forEach((path) => waiting.delete(path));
    try {
      const response = await request("/api/media/previews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths }) });
      if (!response.ok) throw new Error("The previews could not be loaded.");
      const { urls } = await response.json() as { urls: Record<string, string> };
      for (const [path, list] of batch) {
        const url = urls[path];
        if (url) known.set(path, { url, until: now() + KEEP_MS });
        for (const item of list) if (url) item.resolve(url); else item.reject(new Error("This file could not be shown."));
      }
    } catch (error) {
      for (const list of batch.values()) for (const item of list) item.reject(error instanceof Error ? error : new Error("The previews could not be loaded."));
    }
  }

  return function getPreviewUrl(path: string): Promise<string> {
    const cached = known.get(path);
    if (cached && cached.until > now()) return Promise.resolve(cached.url);
    return new Promise((resolve, reject) => {
      if (!waiting.size) {
        setTimeout(() => {
          const paths = [...waiting.keys()];
          for (let start = 0; start < paths.length; start += MAX_PER_CALL) void send(paths.slice(start, start + MAX_PER_CALL));
        }, 0);
      }
      waiting.set(path, [...(waiting.get(path) ?? []), { resolve, reject }]);
    });
  };
}

export const getPreviewUrl = createPreviewLoader();
