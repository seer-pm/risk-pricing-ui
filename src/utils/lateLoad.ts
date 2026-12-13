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
 * Connect was pressed before the wallet code was here. The last session may still be on its way back, and then
 * there is nothing to connect.
 */
export const connectAfterLoad = ({
  isConnected,
  status,
  restored,
  gaveUp,
}: {
  isConnected: boolean;
  /** wagmi's account status */
  status: string;
  /** The last session has been looked for, so "disconnected" means there is none */
  restored: boolean;
  /** The wallet didn't answer in time */
  gaveUp: boolean;
}): "open" | "wait" | "nothing to do" => {
  if (isConnected) return "nothing to do";
  return gaveUp || (restored && status === "disconnected") ? "open" : "wait";
};
