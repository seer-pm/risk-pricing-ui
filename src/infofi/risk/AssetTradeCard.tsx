"use client";

import PredictionsCsvButton from "@/app/(homepage)/components/ParticipateSection/CsvUpload/PredictionsCsvButton";
import PredictAll from "@/app/(homepage)/components/PredictAll";
import AssetHeaderValue from "@/app/(homepage)/components/RiskPricing/AssetHeaderValue";
import PositionValue from "@/app/(homepage)/components/RiskPricing/PositionValue";
import PredictionSlider from "@/app/(homepage)/components/RiskPricing/PredictionSlider";
import { WinnerIcon } from "@/infofi/WinnerIcon";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import {
  TradeWalletProvider,
  useTradeWallet,
} from "@/context/TradeWalletContext";
import { useHasPredictions } from "@/hooks/useHasPredictions";
import type { RiskPricingOutcome } from "@/hooks/useMarketData";

import { RISK_PRICING_MARKET_ID } from "@/consts/markets";

const seerOutcomeUrl = (index: number) =>
  `https://app.seer.pm/markets/100/${RISK_PRICING_MARKET_ID}?outcome=${index}`;

const Body: React.FC<{
  outcome: RiskPricingOutcome;
  outcomes?: RiskPricingOutcome[];
}> = ({ outcome, outcomes }) => {
  const { tradeExecutor } = useTradeWallet();
  const hasPredictions = useHasPredictions(outcomes);
  const reset = useRiskPredictionStore((s) => s.resetRiskPredictions);
  return (
    <>
      <div className="rl-trade-est">
        <p className="if-trade-label">Your estimate</p>
        <AssetHeaderValue outcome={outcome} />
      </div>
      <p className="rl-trade-note">
        Drag to the yearly default risk you believe. Estimates you set for other
        assets on Predict go in the same transaction.
      </p>
      <div className="rl-trade-slider">
        <PredictionSlider outcome={outcome} />
      </div>
      {tradeExecutor ? (
        <PositionValue outcome={outcome} tradeExecutor={tradeExecutor} />
      ) : null}
      {hasPredictions ? (
        <div className="rl-trade-row">
          <button
            type="button"
            className="ef-btn ef-btn--ghost"
            onClick={reset}
          >
            Reset
          </button>
          <PredictionsCsvButton text="Export Predictions" />
        </div>
      ) : null}
      <PredictAll enabled={hasPredictions} variant="trade" />
    </>
  );
};

/**
 * The winner's trade card (Infofi.trade.panel, .if-trade) on the asset page, filled with what the app trades
 * with: this asset's estimate slider and Predict, in one trade wallet, plus the outcome token on Seer.
 * The winner's single-outcome Buy/Sell form is not built: Riskline trades through the batch predict flow.
 */
const AssetTradeCard: React.FC<{
  outcome: RiskPricingOutcome;
  outcomes?: RiskPricingOutcome[];
}> = ({ outcome, outcomes }) => (
  <section className="if-trade rl-trade" aria-labelledby="rl-trade-h">
    <div className="if-trade-head">
      <h2 className="if-trade-title" id="rl-trade-h">
        Predict
      </h2>
      <span className="if-trade-coll">
        sDAI ·{" "}
        <span className="if-chain" data-chain="100">
          Gnosis
        </span>
      </span>
    </div>
    <TradeWalletProvider>
      <Body outcome={outcome} outcomes={outcomes} />
    </TradeWalletProvider>
    <details className="if-trade-more">
      <summary>More: the {outcome.outcome} token on Seer</summary>
      <div className="if-trade-more-row">
        <a
          className="ef-btn ef-btn--ghost"
          href={seerOutcomeUrl(outcome.outcomeIndex)}
          target="_blank"
          rel="noopener"
        >
          Trade {outcome.outcome} on Seer ↗
        </a>
        <a className="ef-btn ef-btn--ghost" href="/predict">
          Every estimate on Predict
        </a>
      </div>
    </details>
    <p className="if-trade-wallet">
      <WinnerIcon name="wallet" size={14} />
      <span>One trade wallet on Gnosis sends every estimate.</span>
    </p>
  </section>
);

export default AssetTradeCard;
