import { Address, createPublicClient, http } from "viem";
import { gnosis } from "viem/chains";

import {
  deserializeMarket,
  Market,
  PoolHourData,
  SerializedMarket,
} from "@/types/market-types";

import {
  getRiskPricingMarket,
  RISK_PRICING_MARKET_ID,
  RiskPricingMarketInfo,
} from "@/consts/markets";

import { cached, type CacheEntry } from "./cached";
import {
  computePrices,
  quarterlyToYearly,
  solveProbsBatchSync,
  solveProbsSync,
} from "./impliedProbsCore";
import { assertWholeFeed, withLivePrices } from "./livePrices";
import {
  buildGrid,
  buildPriceMatrix,
  GRID_STEP_SECONDS,
  poolHourDataToPrice,
} from "./riskChartData";
import { GetTokenResult, getTokensInfo } from "./tokensInfo";

export const SEER_FUNCTIONS = "https://app.seer.pm/.netlify/functions";

export interface RiskPricingSnapshot {
  marketId: Address;
  chainId: number;
  collateral: Address;
  /** Latest pool-hour timestamp (unix seconds) across the outcome pools. */
  updatedAt: number | null;
  assets: {
    index: number;
    name: string;
    symbol: string;
    outcomeToken: Address;
    price: number;
    pdQuarterly: number;
    pdYearly: number;
  }[];
  noToAll: {
    index: number;
    outcomeToken: Address;
    price: number;
    /** Yearly probability that none of the listed assets defaults. */
    probability: number;
  };
  solverMaxErr: number;
}

export interface RiskPricingHistory {
  marketId: Address;
  chainId: number;
  quarter: string;
  startTime: number;
  endTime: number;
  intervalSeconds: number;
  /** Unix seconds; every series below is aligned with this array. */
  times: number[];
  assets: {
    index: number;
    name: string;
    symbol: string;
    outcomeToken: Address;
    pdQuarterly: number[];
    pdYearly: number[];
  }[];
  noToAll: {
    index: number;
    outcomeToken: Address;
    /** Yearly probability that none of the listed assets defaults. */
    probability: number[];
  };
  solverMaxErr: number;
}

// Token symbols never change, so read them on-chain once per server instance.
const tokensCache = new Map<string, GetTokenResult[]>();
export async function getAssetTokens(addresses: Address[]) {
  const key = addresses.join(",");
  const hit = tokensCache.get(key);
  if (hit) return hit;
  const client = createPublicClient({
    chain: gnosis,
    transport: http(
      process.env.NEXT_PUBLIC_GNOSIS_RPC || "https://rpc.gnosis.gateway.fm",
      { timeout: 4_000, retryCount: 1 },
    ),
  });
  try {
    const tokens = await getTokensInfo(addresses, gnosis.id, client);
    tokensCache.set(key, tokens);
    return tokens;
  } catch {
    return undefined;
  }
}

const asJson = async (res: Response, label: string) => {
  if (!res.ok) throw new Error(`${label} request failed (${res.status})`);
  return res.json();
};

const CACHE_TTL_MS = 5 * 60 * 1000;

export type MarketInputs = Awaited<ReturnType<typeof fetchMarketInputs>>;

/**
 * Each pool's price now, from the same index the trades are priced from. Null if it can't be read: the feed's
 * own copy then stands.
 */
const readLivePools = async (chartData: PoolHourData[][]) => {
  const ids = chartData.flatMap((s) => s.at(-1)?.pool.id.toLowerCase() ?? []);
  try {
    const url = process.env.NEXT_PUBLIC_ALGEBRA_SUBGRAPH;
    if (!url) throw new Error("No subgraph address");
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query:
          "query ($ids: [ID!]) { pools(first: 1000, where: { id_in: $ids }) { id sqrtPrice } }",
        variables: { ids },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const { data } = await asJson(res, "Pools");
    const pools = data.pools as { id: string; sqrtPrice: string }[];
    if (pools.length !== ids.length) throw new Error("Pools missing");
    return new Map(pools.map((p) => [p.id.toLowerCase(), p.sqrtPrice]));
  } catch (e) {
    console.error("live pools failed", e instanceof Error ? e.name : "");
    return null;
  }
};

export async function fetchMarketInputs(marketId: Address) {
  const [rawMarket, feed] = await Promise.all([
    fetch(`${SEER_FUNCTIONS}/get-market`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chainId: gnosis.id, id: marketId }),
      cache: "no-store",
    }).then((res) => asJson(res, "Market") as Promise<SerializedMarket>),
    fetch(
      `${SEER_FUNCTIONS}/market-chart?marketId=${marketId}&chainId=${gnosis.id}`,
      { cache: "no-store" },
    ).then((res) => asJson(res, "Market chart") as Promise<PoolHourData[][]>),
  ]);
  const market = deserializeMarket(rawMarket);
  assertWholeFeed(feed, market.wrappedTokens.length);
  const live = await readLivePools(feed);
  const chartData = live
    ? withLivePrices(feed, live, Math.floor(Date.now() / 1000))
    : feed;
  // Outcomes are [...assets, "No To All", "Invalid"].
  const assetCount = market.wrappedTokens.length - 2;
  return { rawMarket, market, chartData, livePrices: !!live, assetCount };
}

export const assetLabel = (
  market: Market,
  tokens: GetTokenResult[] | undefined,
  index: number,
) => {
  const name = market.outcomes[index] ?? "";
  return {
    name,
    symbol: tokens?.[index]?.symbol ?? name.slice(0, 11).toUpperCase(),
  };
};

const snapshotCache = new Map<string, CacheEntry<RiskPricingSnapshot>>();

/**
 * Server-side equivalent of useMarketData: latest pool prices, the implied
 * quarterly PDs, and their yearly conversion, as shown in the UI. Cached for
 * five minutes per market and server instance (the upstream chart data is
 * hourly).
 */
export function getRiskPricingSnapshot(
  marketId: Address = RISK_PRICING_MARKET_ID,
): Promise<RiskPricingSnapshot> {
  return cached(snapshotCache, marketId.toLowerCase(), CACHE_TTL_MS, () =>
    buildSnapshot(marketId),
  );
}

/** Latest price of every outcome, and the yearly PDs they imply */
export function solveLatest({ market, chartData, assetCount }: MarketInputs) {
  const prices = chartData.map((series, index) => {
    const latest = series.at(-1);
    return latest
      ? poolHourDataToPrice(latest, market.wrappedTokens[index])
      : 0;
  });
  const solved = solveProbsSync(prices.slice(0, assetCount));
  const yearlyProbs = solved.probs.map(quarterlyToYearly);
  // "No To All" from the yearly PDs rather than from its own pool, so the numbers agree with each other
  const { priceY: yearlySurvival } = computePrices(yearlyProbs);
  return { prices, solved, yearlyProbs, yearlySurvival };
}

async function buildSnapshot(marketId: Address): Promise<RiskPricingSnapshot> {
  const inputs = await fetchMarketInputs(marketId);
  const { market, chartData, assetCount } = inputs;
  const { prices, solved, yearlyProbs, yearlySurvival } = solveLatest(inputs);

  const updatedAt = chartData.reduce<number | null>((max, series) => {
    const t = series.at(-1)?.periodStartUnix;
    return t !== undefined && (max === null || t > max) ? t : max;
  }, null);

  const tokens = await getAssetTokens(
    market.wrappedTokens.slice(0, assetCount),
  );

  return {
    marketId,
    chainId: gnosis.id,
    collateral: market.collateralToken,
    updatedAt,
    assets: solved.probs.map((pdQuarterly, index) => ({
      index,
      ...assetLabel(market, tokens, index),
      outcomeToken: market.wrappedTokens[index],
      price: prices[index] ?? 0,
      pdQuarterly,
      pdYearly: yearlyProbs[index],
    })),
    noToAll: {
      index: assetCount,
      outcomeToken: market.wrappedTokens[assetCount],
      price: prices[assetCount] ?? 0,
      probability: yearlySurvival,
    },
    solverMaxErr: solved.maxErr,
  };
}

const historyCache = new Map<string, CacheEntry<RiskPricingHistory>>();

/**
 * Server-side equivalent of useRiskPdHistory: every asset's PD on the "Over
 * Time" chart's 4h grid, from the same resampling and batch solver. Cached for
 * five minutes per market, and for good once the market's window has closed.
 */
export function getRiskPricingHistory(
  info: RiskPricingMarketInfo = getRiskPricingMarket()!,
): Promise<RiskPricingHistory> {
  const final = Date.now() / 1000 > info.endTime;
  return cached(
    historyCache,
    info.id.toLowerCase(),
    final ? Infinity : CACHE_TTL_MS,
    () => buildHistory(info),
  );
}

// Six significant digits is well within the pools' own precision, and keeps
// the payload (assets x grid points x 2 series) manageable.
const round = (x: number) => Number(x.toPrecision(6));

/** Every asset's PD on the 4h grid, up to now or to the market's close */
export function solveHistory(
  info: RiskPricingMarketInfo,
  { market, chartData, assetCount }: MarketInputs,
) {
  const assetTokens = market.wrappedTokens.slice(0, assetCount);
  const grid = buildGrid(
    info.startTime,
    Math.min(Math.floor(Date.now() / 1000), info.endTime),
  );
  const { times, matrix } = buildPriceMatrix(
    chartData.slice(0, assetCount),
    assetTokens,
    grid,
  );
  const solved = matrix.length
    ? solveProbsBatchSync(matrix)
    : { probs: [], maxErrs: [] };
  const yearly = solved.probs.map((row) => row.map(quarterlyToYearly));
  return {
    times,
    solved,
    pdYearly: (index: number) => yearly.map((row) => round(row[index])),
    noToAll: yearly.map((row) =>
      round(row.reduce((acc, p) => acc * (1 - p), 1)),
    ),
  };
}

async function buildHistory(
  info: RiskPricingMarketInfo,
): Promise<RiskPricingHistory> {
  const inputs = await fetchMarketInputs(info.id);
  const { market, assetCount } = inputs;
  const assetTokens = market.wrappedTokens.slice(0, assetCount);
  const { times, solved, pdYearly, noToAll } = solveHistory(info, inputs);

  const tokens = await getAssetTokens(assetTokens);

  return {
    marketId: info.id,
    chainId: gnosis.id,
    quarter: info.quarter,
    startTime: info.startTime,
    endTime: info.endTime,
    intervalSeconds: GRID_STEP_SECONDS,
    times,
    assets: assetTokens.map((outcomeToken, index) => ({
      index,
      ...assetLabel(market, tokens, index),
      outcomeToken,
      pdQuarterly: solved.probs.map((row) => round(row[index])),
      pdYearly: pdYearly(index),
    })),
    noToAll: {
      index: assetCount,
      outcomeToken: market.wrappedTokens[assetCount],
      probability: noToAll,
    },
    solverMaxErr: solved.maxErrs.reduce((max, e) => Math.max(max, e), 0),
  };
}
