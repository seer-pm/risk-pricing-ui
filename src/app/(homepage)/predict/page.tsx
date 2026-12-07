"use client";

import { useMemo } from "react";

import clsx from "clsx";

import {
  DefaultAccordion,
  QuarterSwitch,
  ResolvedBanner,
} from "@/infofi/risk/parts";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { TradeWalletProvider } from "@/context/TradeWalletContext";
import { useHasPredictions } from "@/hooks/useHasPredictions";
import { useMarketData } from "@/hooks/useMarketData";

import Loader from "@/components/Loader";

import AdvancedSection from "../components/AdvancedSection";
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
    <main id="main" className="sa-main">
      <header className="rp-qhead">
        <div>
          <h1 className="rp-h1">Set your estimates.</h1>
          <p className="rp-sub">
            Move any asset to the yearly default risk you believe. One trade
            wallet carries every estimate, and one transaction sends them all.
          </p>
        </div>
        <QuarterSwitch />
      </header>
      <div className="rl-predict">
        <section className="rp-sec" aria-label="What counts as default">
          <DefaultAccordion />
        </section>
        <ResolvedBanner />

        {isError ? (
          <section className="ef-empty rp-empty">
            <p className="ef-empty-title">Couldn&apos;t load market data.</p>
            <p>
              The market feed is unreachable right now. Your predictions are
              saved in this browser and nothing has been lost.
            </p>
            <p className="rp-empty-go">
              <button
                type="button"
                className="ef-btn ef-btn--secondary"
                disabled={isRefetching}
                onClick={() => refetch()}
              >
                Try again
              </button>
            </p>
          </section>
        ) : isLoading ? (
          <div className="rl-loading">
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
                <button
                  type="button"
                  className="ef-btn ef-btn--secondary"
                  onClick={resetRiskPredictions}
                >
                  Reset predictions
                </button>
                <PredictionsCsvButton text="Export Predictions" />
              </div>
            ) : null}
            <PredictAll enabled={hasPredictions} />
          </TradeWalletProvider>

          <AdvancedSection />
        </div>
      </div>
    </main>
  );
}
