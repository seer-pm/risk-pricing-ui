/*
  Parts of a page that arrive after it, in files of their own. A deploy deletes the old files and a connection can
  drop, so each download can fail in a tab that is already open. No imports, so the node tests can load it as is.
*/

/**
 * For next/dynamic: the part, or what to show in its place. A rejected import would replace the whole page with
 * "Application error".
 */
export const partOr = <T>(load: Promise<{ default: T }>, instead: T) =>
  load.then(
    (m) => m.default,
    () => instead,
  );

const FIRST_WAIT_MS = 1_500;
const LONGEST_WAIT_MS = 5 * 60_000;

/** How long the page waits before it tries a download again of its own accord: 1.5 s, 6 s, 24 s ... 5 minutes */
export const retryWait = (failures: number) =>
  Math.min(FIRST_WAIT_MS * 4 ** failures, LONGEST_WAIT_MS);

/**
 * How long a press on Connect waits for a wallet that may come back by itself. Long if the browser remembers a
 * session. Short if not: a wallet that still allows the site can come back then too, but most readers have none.
 */
export const reconnectWait = (remembersSession: boolean) =>
  remembersSession ? 8_000 : 1_000;

/**
 * What a press on Connect does. The last session may still be on its way back, and then there is nothing to
 * connect.
 */
export const connectAfterPress = ({
  isConnected,
  status,
  restored,
  gaveUp,
}: {
  isConnected: boolean;
  /** wagmi's account status. It starts as "disconnected", before anyone has looked */
  status: string;
  /** The last session has been looked for */
  restored: boolean;
  /** The wallet didn't answer in time, or the reader pressed again */
  gaveUp: boolean;
}): "open" | "wait" | "nothing to do" => {
  if (isConnected) return "nothing to do";
  const isComing = !restored || status !== "disconnected";
  return isComing && !gaveUp ? "wait" : "open";
};
