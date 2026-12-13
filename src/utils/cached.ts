/* A small promise cache for one server instance. No imports, so the node tests can load it as is. */

export type CacheEntry<T> = { at: number; ttl: number; value: Promise<T> };

/**
 * Per-key promise cache: callers that arrive while a read is running share it. A failed build is dropped so the
 * next request retries, and so is one that `keep` turns down; a `ttl` of Infinity keeps the value for the
 * server's lifetime.
 */
export function cached<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  ttl: number,
  build: () => Promise<T>,
  keep: (value: T) => boolean = () => true,
): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value;
  const entry = { at: Date.now(), ttl, value: build() };
  cache.set(key, entry);
  const drop = () => {
    if (cache.get(key) === entry) cache.delete(key);
  };
  entry.value.then((value) => {
    if (!keep(value)) drop();
  }, drop);
  return entry.value;
}
