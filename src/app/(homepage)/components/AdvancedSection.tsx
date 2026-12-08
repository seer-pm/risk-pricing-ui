import Papa from "papaparse";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { downloadCsvFile } from "@/utils/csv";

import { RISK_PRICING_MARKET_ID } from "@/consts/markets";

/**
 * Advanced: the market on Seer (LP or trade single outcome tokens) and the latest market data as CSV, as the
 * winner's quiet ghost buttons (.if-trade-more-row) inside the Predict card's "More" disclosure.
 */
const AdvancedSection: React.FC = () => {
  const outcomes = useRiskPredictionStore((state) => state.outcomes);
  const handleDownload = () => {
    const data = outcomes.slice(0, -1).map((outcome) => {
      return {
        asset: outcome.outcome,
        probability: outcome.probability,
      };
    });

    const csv = Papa.unparse(data, {
      columns: ["asset", "probability"],
    });
    downloadCsvFile(
      `riskline-predictions-${new Date().toUTCString()}.csv`,
      csv,
    );
  };
  return (
    <div className="if-trade-more-row">
      <a
        className="ef-btn ef-btn--ghost"
        href={`https://app.seer.pm/markets/100/${RISK_PRICING_MARKET_ID}`}
        target="_blank"
        rel="noreferrer noopener"
      >
        LP or trade the tokens on Seer ↗
      </a>
      <button
        type="button"
        className="ef-btn ef-btn--ghost"
        onClick={handleDownload}
        title="The latest market data (updated in the last 24 hours)"
      >
        Download market data (CSV)
      </button>
    </div>
  );
};
export default AdvancedSection;
