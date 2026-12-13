/*
  Whether a trade goes the way the reader asked for. The trade is sized from the live pools, but the reader chose
  it against the numbers on the page, which can be older: "2%, higher than the market's 0.04%" is a sale if the
  pool already stands at 3%. No imports, so the node tests can load it as is.
*/

/** A gap below this share of the price is drift between two reads, not a market that moved */
const DRIFT = 0.005;

export interface Estimate {
  /** What the reader set; undefined if they left the asset alone */
  prediction: number | undefined;
  /** The market's number on the page now */
  page: number;
  /** The market's number on the page when they set it, if it has changed since */
  from?: number;
  /** What the live pools say */
  live: number;
  /** The pool's fee, as a share */
  fee: number;
}

/** 1 up, -1 down, 0 for a move too small to trade (getRiskQuotes isNegligible) */
const side = (to: number, from: number, tolerance: number) =>
  Math.abs(to - from) <= from * tolerance ? 0 : Math.sign(to - from);

/**
 * - "move": trade to the estimate.
 * - "stay": the reader left the asset where the page had it, so the live price stands. Trading to a number that
 *   only repeats an old page would undo whatever moved the market since.
 * - "turned": the trade would go the other way. Nothing may be sent.
 */
export const judgeEstimate = ({
  prediction,
  page,
  from = page,
  live,
  fee,
}: Estimate): "move" | "stay" | "turned" => {
  if (prediction === undefined) return "stay";
  const asked = [side(prediction, page, fee), side(prediction, from, fee)];
  if (asked.includes(0)) return "stay";
  const way = side(prediction, live, fee);
  // within the fee of the live price: getRiskQuotes skips it and says why
  if (way === 0 || asked.every((a) => a === way)) return "move";
  return side(prediction, live, Math.max(fee, DRIFT)) ? "turned" : "stay";
};

const survival = (probs: number[]) =>
  // quarterly, as the "No To All" pool trades
  probs.reduce((all, p) => all * (1 - p), 1) ** (1 / 4);

/**
 * The same question for "No To All", which follows from all the assets together: with several estimates going
 * different ways, each can be right and their sum still turn.
 */
export const noToAllTurned = (
  page: number[],
  pageWithEstimates: number[],
  live: number[],
  liveWithEstimates: number[],
  fee: number,
) => {
  const tolerance = Math.max(fee, DRIFT);
  const asked = side(survival(pageWithEstimates), survival(page), tolerance);
  const way = side(survival(liveWithEstimates), survival(live), tolerance);
  return asked !== 0 && way !== 0 && asked !== way;
};

export interface Turned {
  name: string;
  page: number;
  live: number;
  /** undefined for "No To All", which has no estimate of its own */
  prediction?: number;
}

/** What the reader is told. `format` takes a probability from 0 to 1. */
export const turnedMessage = (
  turned: Turned[],
  format: (probability: number) => string,
) => {
  const lines = turned
    .slice(0, 3)
    .map(({ name, page, live, prediction }) =>
      prediction === undefined
        ? `${name} is now at ${format(live)}, not ${format(page)}.`
        : `${name} is now at ${format(live)}, not ${format(page)}: your ${format(prediction)} would ${prediction > live ? "raise" : "lower"} its risk, not ${prediction > live ? "lower" : "raise"} it.`,
    );
  if (turned.length > 3) lines.push(`So have ${turned.length - 3} more.`);
  return [
    "The market has moved since you set this, so nothing was traded.",
    ...lines,
    "The new numbers are on the page now. Check your estimates, then predict again.",
  ].join("\n");
};
