import Papa from "papaparse";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { downloadCsvFile } from "@/utils/csv";

import { RISK_PRICING_MARKET_ID } from "@/consts/markets";

/**
 * The market on Seer (LP or trade single outcome tokens) and the latest market data as CSV: two small text
 * links at the foot of the Predict card, always shown (every trade card carries a visible Seer link).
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
    <p className="rl-pred-links">
      <a
        href={`https://app.seer.pm/markets/100/${RISK_PRICING_MARKET_ID}`}
        target="_blank"
        rel="noreferrer noopener"
      >
        LP or trade the tokens on Seer ↗
      </a>
      <button
        type="button"
        onClick={handleDownload}
        title="The latest market data (updated in the last 24 hours)"
      >
        Download market data (CSV)
      </button>
    </p>
  );
};
export default AdvancedSection;
