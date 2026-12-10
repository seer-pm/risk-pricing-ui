"use client";

import Papa from "papaparse";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { downloadCsvFile } from "@/utils/csv";

/** The market's latest estimates as CSV (the Advanced card's "Download CSV"). */
export const useDownloadMarketCsv = () => {
  const outcomes = useRiskPredictionStore((state) => state.outcomes);
  return () => {
    const data = outcomes.slice(0, -1).map((outcome) => ({
      asset: outcome.outcome,
      probability: outcome.probability,
    }));
    const csv = Papa.unparse(data, { columns: ["asset", "probability"] });
    downloadCsvFile(
      `riskline-predictions-${new Date().toUTCString()}.csv`,
      csv,
    );
  };
};
