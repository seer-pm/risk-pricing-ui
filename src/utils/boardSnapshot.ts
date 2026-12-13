import { createPublicClient, http } from "viem";
import { gnosis } from "viem/chains";

import { RouterAbi } from "@/abi/Router";
import type { BoardHistory, BoardSnapshot } from "@/types/board";

import { getContractInfo } from "@/consts";
import { getRiskPricingMarket } from "@/consts/markets";

import { changePoints } from "./changePoints";
import { fetchCredoraAssets } from "./credora";
import {
  assetLabel,
  fetchMarketInputs,
  getAssetTokens,
  MarketInputs,
  solveHistory,
  solveLatest,
} from "./riskPricingSnapshot";

/** A part the pages can do without: null when it fails, so it never takes the prices down with it */
const optional = async <T>(label: string, part: Promise<T>) => {
  try {
    return await part;
  } catch (e) {
    console.error(`board: ${label} failed`, e instanceof Error ? e.name : "");
    return null;
  }
};

const readWinningOutcomes = (conditionId: `0x${string}`) =>
  createPublicClient({
    chain: gnosis,
    transport: http(
      process.env.NEXT_PUBLIC_GNOSIS_RPC || "https://rpc.gnosis.gateway.fm",
      { timeout: 4_000, retryCount: 1 },
    ),
  }).readContract({
    address: getContractInfo("gnosisRouter").address,
    abi: RouterAbi,
    functionName: "getWinningOutcomes",
    args: [conditionId],
  }) as Promise<readonly boolean[]>;

const history = async (inputs: MarketInputs): Promise<BoardHistory> => {
  const { times, pdYearly, noToAll } = solveHistory(
    getRiskPricingMarket()!,
    inputs,
  );
  if (!times.length) throw new Error("No history");
  const assets = inputs.market.outcomes
    .slice(0, inputs.assetCount)
    .map((name, index) => ({ index, name, pdYearly: pdYearly(index) }));
  const keep = changePoints([noToAll, ...assets.map((a) => a.pdYearly)]);
  const pick = (series: number[]) => keep.map((i) => series[i]);
  return {
    times: pick(times),
    assets: assets.map((a) => ({ ...a, pdYearly: pick(a.pdYearly) })),
    noToAll: pick(noToAll),
  };
};

/**
 * Reads and solves everything the read-only pages draw, once on the server instead of in every visitor's
 * browser: the market and its pool prices, the default risks they imply now and over time, the Credora
 * ratings of the market's assets, and whether the market has resolved.
 */
export async function getBoardSnapshot(): Promise<BoardSnapshot> {
  const readAt = new Date().toISOString();
  const [inputs, allRatings] = await Promise.all([
    fetchMarketInputs(getRiskPricingMarket()!.id),
    optional("credora", fetchCredoraAssets()),
  ]);
  const { market, rawMarket, assetCount } = inputs;
  // Awaited before the solvers start: they hold the thread, which would let these reads time out
  const [tokens, winningOutcomes] = await Promise.all([
    getAssetTokens(market.wrappedTokens.slice(0, assetCount)),
    optional("winning outcomes", readWinningOutcomes(market.conditionId)),
  ]);
  const { prices, yearlyProbs, yearlySurvival } = solveLatest(inputs);
  const past = await optional("history", history(inputs));

  const probabilities = [...yearlyProbs, yearlySurvival, 0];
  const names = market.outcomes
    .slice(0, assetCount)
    .map((name) => name.toLowerCase());
  return {
    readAt,
    livePrices: inputs.livePrices,
    market: rawMarket,
    outcomes: market.wrappedTokens.map((outcomeId, index) => ({
      outcomeId,
      outcome: market.outcomes[index] ?? "",
      symbol: assetLabel(market, tokens, index).symbol,
      collateral: market.collateralToken,
      outcomeIndex: index,
      price: prices[index] ?? 0,
      probability: probabilities[index] ?? 0,
    })),
    history: past,
    credora:
      allRatings &&
      Object.fromEntries(
        Object.entries(allRatings).filter(([name]) => names.includes(name)),
      ),
    winningOutcomes,
  };
}

/** Every part was read: only then is the answer worth keeping for minutes */
export const isComplete = (b: BoardSnapshot) =>
  b.livePrices && !!b.history && !!b.credora && !!b.winningOutcomes;
