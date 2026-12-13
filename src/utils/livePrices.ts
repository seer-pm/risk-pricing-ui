/*
  Seer's price feed (market-chart) answers with its stored copy and refreshes it afterwards, so its last point
  can be from before the newest trade, however fresh the request. The pools are read too, and win. No imports, so
  the node tests can load it as is.
*/

type Point = {
  pool: { id: string };
  sqrtPrice: string;
  periodStartUnix: number;
};

/** One pool step (0.01%) is as fine as the feed goes: a smaller gap is its rounding, not a trade */
const ROUNDING = 2e-4;

/**
 * Throws unless the feed has one series per outcome. Prices are matched to outcomes by position, so a short
 * list would put every price on the wrong asset. A single empty series is fine: "Invalid" never trades, and a
 * new quarter's pools start empty.
 */
export const assertWholeFeed = (
  chart: readonly (readonly unknown[])[],
  outcomes: number,
) => {
  if (
    !Array.isArray(chart) ||
    chart.length !== outcomes ||
    !chart.some((series) => series.length)
  )
    throw new Error("The price feed is incomplete");
};

/** The feed, with the pool's price now as one more point wherever it has moved since the feed's last one */
export const withLivePrices = <P extends Point>(
  chart: P[][],
  live: ReadonlyMap<string, string>,
  now: number,
): P[][] =>
  chart.map((series) => {
    const last = series[series.length - 1];
    const sqrtPrice = last && live.get(last.pool.id.toLowerCase());
    if (!sqrtPrice) return series;
    const moved = (Number(sqrtPrice) / Number(last.sqrtPrice)) ** 2 - 1;
    return Math.abs(moved) > ROUNDING
      ? [...series, { ...last, sqrtPrice, periodStartUnix: now }]
      : series;
  });
