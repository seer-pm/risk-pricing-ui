import type { Address } from "viem";

import type { RiskAssetData } from "@/consts/markets";

import type { SerializedMarket } from "./market-types";

export interface RiskPricingOutcome {
  outcomeId: Address;
  outcome: string;
  collateral: Address;
  price: number;
  /** Yearly, 0 to 1: the PD, or for "No To All" the chance that no asset defaults */
  probability: number;
  outcomeIndex: number;
  symbol: string;
}

/** The PD history at the points where something moved, plus the first and the last (see riskPricingSnapshot) */
export interface BoardHistory {
  /** Unix seconds; the series below line up with it */
  times: number[];
  assets: { index: number; name: string; pdYearly: number[] }[];
  noToAll: number[];
}

/**
 * Everything the board, asset, quarter and history pages draw, in one answer (/api/board). A null part could
 * not be read this time; the market and its prices are always there, or the request fails. When they can't be read
 * now, the server sends its last answer for up to 15 minutes, with that answer's own `readAt`.
 */
export interface BoardSnapshot {
  /** When the server read the prices, ISO: what the page prints as "Read ..." */
  readAt: string;
  /** False when the pools couldn't be read: the prices are then the feed's copy, older than readAt */
  livePrices: boolean;
  market: SerializedMarket;
  outcomes: RiskPricingOutcome[];
  history: BoardHistory | null;
  credora: Record<string, RiskAssetData> | null;
  /** GnosisRouter.getWinningOutcomes: any true means the market has resolved */
  winningOutcomes: readonly boolean[] | null;
}
