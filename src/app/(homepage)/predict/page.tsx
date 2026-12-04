"use client";

import { useMemo } from "react";

import { Button } from "@kleros/ui-components-library";
import clsx from "clsx";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { TradeWalletProvider } from "@/context/TradeWalletContext";
import { useHasPredictions } from "@/hooks/useHasPredictions";
import { useMarketData } from "@/hooks/useMarketData";

import Loader from "@/components/Loader";

import AdvancedSection from "../components/AdvancedSection";
import {
  MarketQuestion,
  QuarterSwitch,
  ResolvedBanner,
} from "../components/Header";
import ParticipateSection from "../components/ParticipateSection";
import PredictionsCsvButton from "../components/ParticipateSection/CsvUpload/PredictionsCsvButton";
import PredictAll from "../components/PredictAll";
import AssetGroups from "../components/RiskPricing/AssetGroups";
import { sortOutcomesByCategory } from "../components/RiskPricing/constants";
import NoToAllStrip from "../components/RiskPricing/NoToAllStrip";

/**
 * Predict: the participate flow that used to sit under the chart on the single
 * home page, unchanged in logic - trade wallet, CSV upload, the pinned No To
 * All strip, every asset's slider, reset / export, and one Predict for all.
 */
export default function Predict() {
  const { data, isLoading, isError, refetch, isRefetching } = useMarketData();
  const resetRiskPredictions = useRiskPredictionStore(
    (state) => state.resetRiskPredictions,
  );
  const hasPredictions = useHasPredictions(data?.outcomes);

  // "No To All" and "Invalid" stay pinned to the end, which is what the
  // slice(0, -2) / at(-2) reads below rely on.
  const sortedOutcomes = useMemo(
    () =>
      data?.outcomes
        ? sortOutcomesByCategory(data.outcomes, ({ outcome }) => outcome)
        : undefined,
    [data?.outcomes],
  );
  const assetOutcomes = useMemo(
    () => sortedOutcomes?.slice(0, -2),
    [sortedOutcomes],
  );
  const noToAllOutcome = sortedOutcomes?.at(-2);

  return (
    <div className="rl-main mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
      <div className="mx-auto max-w-[920px] space-y-6">
        <section aria-labelledby="rl-predict-h" className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-6 max-md:flex-col max-md:gap-4">
            <div>
              <h1
                id="rl-predict-h"
                className="text-fg text-[2.5rem] leading-tight font-medium tracking-[-0.02em] max-md:text-[2.0625rem]"
              >
                Set your estimates.
              </h1>
              <p className="text-fg-2 mt-3 max-w-[62ch] text-base">
                Move any asset to the yearly default risk you believe. One trade
                wallet carries every estimate, and one transaction sends them
                all.
              </p>
            </div>
            <QuarterSwitch />
          </div>
          <MarketQuestion />
          <ResolvedBanner />
        </section>

        {isError ? (
          <div className="border-line rounded-panel flex h-96 w-full flex-col items-center justify-center gap-4 border border-dashed px-4 text-center">
            <p className="text-fg text-base font-medium">
              Couldn&apos;t load market data
            </p>
            <p className="text-fg-2 max-w-100 text-sm">
              The market feed is unreachable right now. Your predictions are
              saved locally and nothing has been lost.
            </p>
            <Button
              variant="secondary"
              small
              isLoading={isRefetching}
              text="Try again"
              onPress={() => refetch()}
            />
          </div>
        ) : isLoading ? (
          <div className="flex h-96 w-full items-center justify-center">
            <Loader />
          </div>
        ) : null}

        <div className="flex flex-col gap-4">
          <TradeWalletProvider>
            <ParticipateSection />
            {/* "No To All" is the one number every asset slider moves, so it
                is pinned above them. "Invalid" is never traded and never
                shown - the slice drops both. */}
            {noToAllOutcome ? <NoToAllStrip outcome={noToAllOutcome} /> : null}
            {assetOutcomes ? <AssetGroups assets={assetOutcomes} /> : null}
            {hasPredictions ? (
              <div
                className={clsx(
                  "flex w-full flex-wrap justify-between gap-4",
                  "flex-col-reverse items-start sm:flex-row sm:items-center",
                )}
              >
                <Button
                  variant="secondary"
                  small
                  text="Reset Predictions"
                  onPress={resetRiskPredictions}
                />
                <PredictionsCsvButton text="Export Predictions" />
              </div>
            ) : null}
            <PredictAll enabled={hasPredictions} />
          </TradeWalletProvider>

          <AdvancedSection />
        </div>
      </div>
    </div>
  );
}
