/*
  One read from a source the prices depend on: a time limit, and one more go when it fails for a passing reason
  (too busy, a server error, a lost connection, no answer). Without the limit a source that never answered held
  the request until the host cut it off. No imports, so the node tests can load it as is.
*/

/** The slowest answer seen was under 3 s */
const LIMIT_MS = 6_000;
const PAUSE_MS = 300;

export const readUpstream = async <T>(
  label: string,
  url: string,
  init: RequestInit = {},
  limitMs = LIMIT_MS,
): Promise<T> => {
  for (let attempt = 1; ; attempt++) {
    let refused = false;
    try {
      const res = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(limitMs),
      });
      if (res.ok) return (await res.json()) as T;
      // Any other 4xx says the request itself is wrong: asking again gets the same
      refused = res.status < 500 && res.status !== 429;
      throw new Error(`${label} request failed (${res.status})`);
    } catch (e) {
      console.error(`${label} read ${attempt} failed:`, (e as Error).message);
      if (refused || attempt === 2) throw e;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  }
};
