/*
  What a prediction trades to: a target price per traded outcome, measured against the pools as they are right now
  rather than against the page's numbers, which can be minutes old. Imports with their file names, so the node
  tests can load it as is.
*/
import {
  computePrices,
  quarterlyToYearly,
  yearlyToQuarterly,
} from "./impliedProbsCore.ts";
import { judgeEstimate, noToAllTurned, type Turned } from "./tradeDirection.ts";
import { pricesOutOfLine } from "./tradeStops.ts";

/** Solver results further than this from the pool prices are not trusted. Matches the solver's own bar. */
const MARKET_SOLVE_TOL = 1e-8;

export interface TargetAsset {
  outcomeId: string;
  outcome: string;
  /** Yearly PD on the page */
  probability: number;
}

interface TargetsInput {
  assets: TargetAsset[];
  noToAllName: string;
  /** The assets' pools in order, then the "No To All" pool */
  pools: { price: number; fee: number }[];
  /** What the reader set (yearly PD), and the page's number when they set it */
  predictions: Record<string, number>;
  predictedFrom: Record<string, number>;
  /** Quarterly PDs from the pool prices */
  solve: (
    noToAllPrice: number,
    assetPrices: number[],
  ) => Promise<{ probs: number[]; maxErr: number }>;
}

type TargetsResult =
  | { kind: "targets"; targets: number[]; isMoved: boolean[] }
  /** The trade would go the other way than the page said. `live`: what the pools say, in the same order. */
  | {
      kind: "turned";
      turned: Turned[];
      live: { price: number; probability: number }[];
    };

const survivalOf = (probs: number[]) =>
  probs.reduce((all, p) => all * (1 - p), 1);

/**
 * Predictions and the page's numbers are yearly PDs; the pools trade on quarterly-implied prices, so convert
 * before pricing the trade.
 *
 * Solve over the assets only. "No To All" is a survival probability, not a PD, so it is never fed to
 * computePrices as another asset; its model price is priceY.
 *
 * An asset the user has not moved is priced from the live pool, so it only trades by the amount the coupling
 * between outcomes implies.
 *
 * "No To All" is traded relative to its own pool. The market does not have to be internally consistent - the
 * asset pools can imply one survival probability while the "No To All" pool trades at another - and aiming at
 * the model's priceY outright spent the user's collateral closing that gap: it bought "No To All" on every
 * submission, including ones where the user had dragged it down. Scaling the pool price by how far the user moved
 * the implied survival keeps the direction they asked for, and leaves the pool alone when they changed nothing.
 */
export const riskTargets = async ({
  assets,
  noToAllName,
  pools,
  predictions,
  predictedFrom,
  solve,
}: TargetsInput): Promise<TargetsResult> => {
  const noToAll = pools[pools.length - 1];
  const solved = await solve(
    noToAll.price,
    pools.slice(0, -1).map((pool) => pool.price),
  ).catch(() => undefined);
  // Without the live market there is nothing to measure the estimates from: the page's numbers can be minutes
  // old, and trading the other assets back to them would undo whatever moved the market since
  if (solved && !(solved.maxErr < MARKET_SOLVE_TOL))
    throw new Error(
      pricesOutOfLine(
        assets.map(({ outcome }, i) => ({
          name: outcome,
          price: pools[i].price,
        })),
      ),
    );
  if (!solved)
    throw new Error(
      "Could not work out the market's current risks from its prices. Nothing was traded, please try again.",
    );
  const marketProbs = solved.probs;
  const live = marketProbs.map(quarterlyToYearly);
  const page = assets.map((asset) => asset.probability);

  const verdicts = assets.map((asset, index) =>
    judgeEstimate({
      prediction: predictions[asset.outcomeId],
      page: page[index],
      from: predictedFrom[asset.outcomeId],
      live: live[index],
      fee: pools[index].fee,
    }),
  );
  // Also true for an estimate too close to the page's number to trade: getRiskQuotes then skips the leg, and the
  // notes say why
  const isMoved = assets.map(
    ({ outcomeId, probability }) =>
      predictions[outcomeId] !== undefined &&
      predictions[outcomeId] !== probability,
  );
  const userProbs = assets.map((asset, index) =>
    verdicts[index] === "move"
      ? yearlyToQuarterly(predictions[asset.outcomeId])
      : marketProbs[index],
  );

  const turned: Turned[] = assets.flatMap((asset, index) => {
    if (verdicts[index] !== "turned") return [];
    const prediction = predictions[asset.outcomeId];
    const from = predictedFrom[asset.outcomeId] ?? page[index];
    const isFromTurned =
      Math.sign(prediction - from) !== Math.sign(prediction - live[index]);
    return {
      name: asset.outcome,
      page: isFromTurned ? from : page[index],
      live: live[index],
      prediction,
    };
  });
  if (
    !turned.length &&
    noToAllTurned(
      page,
      assets.map(({ outcomeId }, i) => predictions[outcomeId] ?? page[i]),
      live,
      userProbs.map(quarterlyToYearly),
      noToAll.fee,
    )
  )
    turned.push({
      name: noToAllName,
      page: survivalOf(page),
      live: survivalOf(live),
    });
  if (turned.length)
    return {
      kind: "turned",
      turned,
      live: [...live, survivalOf(live)].map((probability, index) => ({
        probability,
        price: pools[index].price,
      })),
    };

  const market = computePrices(marketProbs);
  const user = computePrices(userProbs);
  const noToAllTarget =
    market.priceY > 0
      ? noToAll.price * (user.priceY / market.priceY)
      : user.priceY;
  // index 0..n-1 = assets, index n = "No To All"
  return {
    kind: "targets",
    targets: [...user.prices, noToAllTarget],
    isMoved,
  };
};
