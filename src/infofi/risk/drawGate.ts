/*
  When a risk page may draw, and whether the data behind a drawing has really changed. No imports, so the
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

type SignedModel = {
  assets: { name: string; pdYearly: number }[];
  noToAll: { probabilityYearly: number };
  history: { times: string[] };
  period: { resolved: boolean; answeredAt?: string };
  meta: { credoraFetchedAt?: string; credoraFailed?: boolean };
};

/**
 * What a reader would see change: every PD, the No To All price, the history's length, the answer and
 * Credora's state. A refetch that brings the same numbers gives the same signature, so it never asks for
 * a redraw.
 */
export const modelSignature = (m: SignedModel | undefined) =>
  m
    ? [
        m.assets.map((a) => `${a.name}:${a.pdYearly.toPrecision(6)}`).join(","),
        m.noToAll.probabilityYearly.toPrecision(6),
        m.history.times.length,
        m.period.resolved ? "resolved" : "open",
        m.period.answeredAt ?? "",
        m.meta.credoraFetchedAt
          ? "credora"
          : m.meta.credoraFailed
            ? "nocredora"
            : "",
      ].join("|")
    : "";
