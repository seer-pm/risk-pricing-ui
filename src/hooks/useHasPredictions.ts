"use client";

import { useMemo } from "react";

import { Address } from "viem";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { RiskPricingOutcome } from "./useMarketData";

/**
 * Whether any estimate differs from the market's price - what enables Predict
 * and shows Reset / Export. Lifted verbatim out of the old home page so the
 * Predict and asset pages answer it the same way.
 */
export const useHasPredictions = (outcomes?: RiskPricingOutcome[]) => {
  const predictions = useRiskPredictionStore((state) => state.riskPredictions);
  return useMemo(() => {
    const outcomeMap = new Map(
      (outcomes ?? []).map((o) => [o.outcomeId, o.probability]),
    );
    return Object.entries(predictions).some(
      ([predictionOutcomeId, prediction]) => {
        const marketProbability = outcomeMap.get(
          predictionOutcomeId as Address,
        );
        // not a truthiness test: a PD dragged to exactly 0 is a prediction
        return prediction !== undefined && prediction !== marketProbability;
      },
    );
  }, [predictions, outcomes]);
};
