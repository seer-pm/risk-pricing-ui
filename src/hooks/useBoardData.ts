"use client";

import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import {
  type AssetCategoryId,
  getAssetCategory,
  sortOutcomesByCategory,
} from "@/app/(homepage)/components/RiskPricing/constants";

import {
  yearlySurvivalToQuarterly,
  yearlyToQuarterly,
} from "@/utils/impliedProbsCore";
import type { RiskPricingHistory } from "@/utils/riskPricingSnapshot";

import { RiskAssetData } from "@/consts/markets";

import { useCredoraAssets } from "./useCredoraAssets";
import { RiskPricingOutcome, useMarketData } from "./useMarketData";

/*
  Read-only view models for the InfoFi board, asset, quarter and history pages.
  Nothing here prices or trades: it joins what the app already loads (market
  PDs from useMarketData, Credora ratings from /api/credora) with the public
  history endpoint the app already serves (/api/v1/risk-pricing/history).
*/

export type ZoneId = "low" | "moderate" | "high" | "critical";

export const ZONES: { id: ZoneId; label: string; from: number; to: number }[] =
  [
    { id: "low", label: "Low", from: 0, to: 2 },
    { id: "moderate", label: "Moderate", from: 2, to: 5 },
    { id: "high", label: "High", from: 5, to: 10 },
    { id: "critical", label: "Critical", from: 10, to: 100 },
  ];

/** Same thresholds as RiskPricing/constants `zones`: 2%, 5% and 10% a year. */
export const zoneOf = (pdPercent: number): ZoneId =>
  pdPercent < 2
    ? "low"
    : pdPercent < 5
      ? "moderate"
      : pdPercent < 10
        ? "high"
        : "critical";

export const zoneLabel = (zone: ZoneId) =>
  ZONES.find(({ id }) => id === zone)!.label;

/** Credora's letter scale, best first. */
export const RATING_ORDER = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D",
];

export const ratingRank = (rating?: string | null) => {
  if (!rating) return -1;
  return RATING_ORDER.indexOf(rating.trim().toUpperCase());
};

export interface BoardAsset {
  outcome: RiskPricingOutcome;
  /** The outcome name, e.g. "weETH" - what the page shows and links by. */
  name: string;
  /** Yearly PD in percent. */
  pd: number;
  /** Quarterly PD in percent. */
  pdQuarter: number;
  /** Outcome token price in sDAI. */
  price: number;
  zone: ZoneId;
  category: AssetCategoryId;
  categoryLabel: string;
  credora?: RiskAssetData;
  /** Credora letter rating, if Credora rates the asset. */
  rating?: string;
  /** Yearly PD at the first point of the price history, in percent. */
  pdAtOpen?: number;
  /** Change since the first history point, in percentage points. */
  change?: number;
  /** 1 = riskiest. */
  riskRank: number;
}

export const assetHref = (name: string) => `/asset/${encodeURIComponent(name)}`;

export const useRiskHistory = () =>
  useQuery<RiskPricingHistory>({
    queryKey: ["riskPricingHistory"],
    staleTime: 5 * 60 * 1000,
    // One retry, not three: a failing source would hold the risk pages' skeleton for ~7 s (R4)
    retry: 1,
    queryFn: async () => {
      const res = await fetch("/api/v1/risk-pricing/history");
      if (!res.ok) throw new Error(`History request failed (${res.status})`);
      return res.json();
    },
  });

export const useBoardData = () => {
  const market = useMarketData();
  const credora = useCredoraAssets();
  const history = useRiskHistory();

  const outcomes = market.data?.outcomes;

  const assets = useMemo((): BoardAsset[] | undefined => {
    if (!outcomes || outcomes.length < 3) return undefined;
    // The tail is [...assets, "No To All", "Invalid"], as everywhere else.
    const assetOutcomes = outcomes.slice(0, -2);
    const byIndex = new Map(
      (history.data?.assets ?? []).map((a) => [a.index, a]),
    );
    const rows = assetOutcomes.map((outcome) => {
      const pd = outcome.probability * 100;
      const category = getAssetCategory(outcome.outcome);
      const credoraData = credora.data?.[outcome.outcome.toLowerCase()];
      const series = byIndex.get(outcome.outcomeIndex);
      const first = series?.pdYearly.find((v) => Number.isFinite(v));
      const pdAtOpen = first !== undefined ? first * 100 : undefined;
      return {
        outcome,
        name: outcome.outcome,
        pd,
        pdQuarter: yearlyToQuarterly(outcome.probability) * 100,
        price: outcome.price,
        zone: zoneOf(pd),
        category: category.id,
        categoryLabel: category.label,
        credora: credoraData,
        rating: credoraData?.metrics_rating || undefined,
        pdAtOpen,
        change: pdAtOpen !== undefined ? pd - pdAtOpen : undefined,
        riskRank: 0,
      };
    });
    [...rows]
      .sort((a, b) => b.pd - a.pd)
      .forEach((row, i) => {
        row.riskRank = i + 1;
      });
    return rows;
  }, [outcomes, credora.data, history.data]);

  const noToAllOutcome = outcomes?.at(-2);
  const noToAll = noToAllOutcome
    ? {
        outcome: noToAllOutcome,
        /** Yearly chance that none of the listed assets defaults, percent. */
        pd: noToAllOutcome.probability * 100,
        quarter: yearlySurvivalToQuarterly(noToAllOutcome.probability) * 100,
      }
    : undefined;

  /** Category-grouped, as the prediction list and the charts order them. */
  const sortedOutcomes = useMemo(
    () =>
      outcomes
        ? sortOutcomesByCategory(outcomes, ({ outcome }) => outcome)
        : undefined,
    [outcomes],
  );

  return {
    market,
    credora,
    history,
    assets,
    noToAll,
    sortedOutcomes,
  };
};
