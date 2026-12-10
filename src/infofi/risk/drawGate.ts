/*
  When a risk page may draw. No imports, so the
  node:test suite (drawGate.test.mjs) can load this file as it is.
*/

export type DrawSources = {
  hasModel: boolean;
  /** The PD solver's state: only "done" has numbers to draw */
  solver: string;
  credoraLoading: boolean;
  historyLoading: boolean;
  /** The on-chain resolution read (getWinningOutcomes) */
  resolutionLoading: boolean;
};

/**
 * A page draws once, when every source has settled. The resolution read is one of them: the board and
 * /quarters word their dates and payout line from it, so drawing before it lands would say "no answer
 * yet" about a resolved market until the next page.
 */
export const readyToDraw = (s: DrawSources) =>
  s.hasModel &&
  s.solver === "done" &&
  !s.credoraLoading &&
  !s.historyLoading &&
  !s.resolutionLoading;
