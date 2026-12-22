"use client";

import { useMemo } from "react";

import {
  DefaultAccordion,
  QuarterLine,
  ResolvedBanner,
  RiskSkeleton,
} from "@/infofi/risk/parts";
import { WinnerIcon } from "@/infofi/WinnerIcon";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import BehindTradeNote from "@/components/BehindTradeNote";
import { TradeWalletProvider } from "@/context/TradeWalletContext";
import Web3Context from "@/context/Web3Context";
import { useHasPredictions } from "@/hooks/useHasPredictions";
import { useMarketData } from "@/hooks/useMarketData";

import AdvancedSection from "../components/AdvancedSection";
import CsvUpload from "../components/ParticipateSection/CsvUpload";
import PredictionsCsvButton from "../components/ParticipateSection/CsvUpload/PredictionsCsvButton";
import { TradeWallet } from "../components/ParticipateSection/TradeWallet";
import PredictAll from "../components/PredictAll";
import AssetGroups from "../components/RiskPricing/AssetGroups";
import { sortOutcomesByCategory } from "../components/RiskPricing/constants";
import NoToAllStrip from "../components/RiskPricing/NoToAllStrip";

/**
 * Predict: the batch flow (the app's own page; the winner has none), laid out like the winner's asset page:
 * the estimates in the main column, and the winner's trade card (.if-trade) beside them with everything
 * that sends them - reset / export, Predict, and the market on Seer. Same parts and logic as before:
 * trade wallet, CSV upload, the pinned No To All strip, every asset's slider, one Predict for all.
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
            Move any asset to the yearly default risk you believe. Then send all
            your estimates in one go, from one trade wallet. Your wallet may ask
            you to confirm more than once.
          </p>
          <QuarterLine />
        </div>
      </header>

      <BehindTradeNote />
      <Web3Context>
        <TradeWalletProvider>
          <div className="rl-pred">
            <div className="rl-pred-main">
              <ResolvedBanner />
              {/* Shown once a wallet is connected (or while it loads) */}
              <TradeWallet />

              <section aria-label="What counts as default">
                <DefaultAccordion />
              </section>

              <section className="rl-pred-est" aria-labelledby="rl-pred-h">
                <div className="rp-sec-head">
                  <h2 className="if-h2" id="rl-pred-h">
                    Your estimates.
                  </h2>
                  <CsvUpload />
                </div>
                <p className="rp-sec-line">
                  Choose how many assets you predict: the same capital backs
                  every estimate at once.
                </p>

                {isError ? (
                  <section className="ef-empty rp-empty">
                    <p className="ef-empty-title">
                      Couldn&apos;t load market data.
                    </p>
                    <p>
                      The market feed is unreachable right now. Your predictions
                      are saved in this browser and nothing has been lost.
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
                  <RiskSkeleton page="predict" />
                ) : null}

                <div className="rl-pred-list">
                  {/* "No To All" is the one number every asset slider moves, so
                    it is pinned above them. "Invalid" is never traded and never
                    shown - the slice drops both. */}
                  {noToAllOutcome ? (
                    <NoToAllStrip outcome={noToAllOutcome} />
                  ) : null}
                  {assetOutcomes ? (
                    <AssetGroups assets={assetOutcomes} />
                  ) : null}
                </div>
              </section>
            </div>

            <aside className="rl-pred-side" aria-label="Predict">
              <section className="if-trade" aria-labelledby="rl-pred-go">
                <div className="if-trade-head">
                  <h2 className="if-trade-title" id="rl-pred-go">
                    Predict
                  </h2>
                  <span className="if-trade-coll">
                    sDAI ·{" "}
                    <span className="if-chain" data-chain="100">
                      Gnosis
                    </span>
                  </span>
                </div>
                <p className="rl-pred-note">
                  {hasPredictions
                    ? "All the estimates you moved are sent in one go. Your wallet may ask you to confirm more than once."
                    : "Move a slider away from the market estimate to make a prediction."}
                </p>
                {hasPredictions ? (
                  <div className="rl-pred-row">
                    <button
                      type="button"
                      className="ef-btn ef-btn--ghost"
                      onClick={resetRiskPredictions}
                    >
                      Reset predictions
                    </button>
                    <PredictionsCsvButton text="Export predictions" />
                  </div>
                ) : null}
                <PredictAll enabled={hasPredictions} variant="trade" />
                <AdvancedSection />
                <p className="if-trade-wallet">
                  <WinnerIcon name="wallet" size={14} />
                  <span>One trade wallet on Gnosis sends every estimate.</span>
                </p>
              </section>
            </aside>
          </div>
        </TradeWalletProvider>
      </Web3Context>
    </main>
  );
}
