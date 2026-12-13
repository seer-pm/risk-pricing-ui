/*
  How long the page keeps asking for newer numbers. No imports, so the node tests can load it as is.
*/

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

/** The price index needs a moment to see a trade, so a board read this soon after one may still miss it */
const INDEXING = 15 * SECOND;

type Read = { readAt: string; livePrices: boolean };

/** Whether the board's numbers are from before the reader's own trade. Both times are the server's. */
export const isBehindTrade = (
  board: Read | undefined,
  tradedAt: number,
): boolean =>
  !!board &&
  tradedAt > 0 &&
  Date.parse(board.readAt) <
    // without the pools' own prices the feed's copy can be older than it looks (livePrices.ts)
    tradedAt + (board.livePrices ? INDEXING : 30 * MINUTE);

/**
 * Milliseconds until the next request, or false to stop.
 * - After the reader's own trade: until the numbers are newer than it. The CDN serves the copy from before for up
 *   to a minute, then once more while it fetches the next.
 * - The first visitor after a quiet spell gets the CDN's last copy (up to 15 minutes old) while it fetches the
 *   next one, which can take longer than one wait: a few more tries.
 */
export const askAgainIn = (
  board: Read | undefined,
  tradedAt: number,
  reads: number,
  now: number,
): number | false => {
  if (!board) return false;
  if (isBehindTrade(board, tradedAt))
    return now - tradedAt < 15 * MINUTE ? 8 * SECOND : MINUTE;
  return reads <= 3 && now - Date.parse(board.readAt) > 2 * MINUTE
    ? 8 * SECOND
    : false;
};

/**
 * How long a request for newer numbers may take. The next one waits for it, so one that is never answered would
 * stop the asking. The first read has no limit: until it arrives there is nothing to show.
 */
export const refreshLimit = (hasNumbers: boolean, ms = 10 * SECOND) =>
  // browsers from before 2022 don't have it, and go without
  hasNumbers && "timeout" in AbortSignal ? AbortSignal.timeout(ms) : undefined;

/** Two CDN servers can hold copies of different ages: the page never goes back to the older one */
export const newerOf = <T extends Read>(next: T, shown: T | undefined): T =>
  shown && Date.parse(next.readAt) < Date.parse(shown.readAt) ? shown : next;
