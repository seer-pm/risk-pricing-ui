"use client";
import { useMemo } from "react";

import { payoutShares } from "@/utils/payoutShares";

import { useGetWinningOutcomes } from "./useGetWinningOutcomes";
import { useMarketData } from "./useMarketData";

/**
 * Resolution state of the 1-level multicategorical risk pricing market.
 *
 * Uses GnosisRouter.getWinningOutcomes(conditionId) on-chain as the
 * authoritative resolved gate, and the payout numerators reported by the
 * Seer API to compute each outcome's share of the collateral
 * (payoutFractions[i] = numerator_i / denominator).
 *
 * For what a wallet holds and redeems: it reads the chain itself and needs the
 * wallet code. The read-only pages take the same answer from /api/board.
 */
export const useRiskMarketResolution = () => {
  const { data, isLoading: isLoadingMarket } = useMarketData();
  const marketData = data?.marketData;

  const {
    data: winningOutcomes,
    isLoading: isLoadingWinningOutcomes,
    refetch,
  } = useGetWinningOutcomes(marketData?.conditionId);

  const isResolved = useMemo(
    () => !!winningOutcomes?.some((isWinning) => isWinning),
    [winningOutcomes],
  );

  const payoutFractions = useMemo(
    () => payoutShares(marketData?.payoutNumerators, winningOutcomes),
    [marketData?.payoutNumerators, winningOutcomes],
  );

  return {
    isResolved,
    winningOutcomes,
    payoutFractions,
    isLoading: isLoadingMarket || isLoadingWinningOutcomes,
    refetch,
  };
};
