"use client";

import React from "react";

import Papa from "papaparse";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { MoreLink } from "@/components/infofi";

import { cn, formatPd } from "@/utils";
import { downloadCsvFile } from "@/utils/csv";

import { RISK_PRICING_MARKET_ID } from "@/consts/markets";
import { FOCUS_RING } from "@/consts/styles";

export const SEER_MARKET_URL = `https://app.seer.pm/markets/100/${RISK_PRICING_MARKET_ID}`;

/** The market's latest estimates as CSV (was the Advanced card's "Download CSV"). */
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

/**
 * Under the board: the headline number (any default within a year) and the
 * ways out - the definition, the full market on Seer for LPs and token
 * traders, the CSV, and the public API.
 */
const BoardUnder: React.FC<{
  noToAll?: { pd: number; quarter: number; price?: number };
  assetCount: number;
}> = ({ noToAll, assetCount }) => {
  const download = useDownloadMarketCsv();
  return (
    <section
      aria-label="Any default within a year"
      className="mt-16 grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div>
        <p className="text-fg-2 text-[13px]">
          Chance at least one of the {assetCount} defaults within a year
        </p>
        <p className="text-fg my-1 font-mono text-[2.0625rem] tabular-nums">
          {noToAll ? formatPd(100 - noToAll.pd) : "–"}
        </p>
        {noToAll ? (
          <p className="text-fg-2 text-[13px]">
            No To All: {formatPd(noToAll.pd)} a year ·{" "}
            {formatPd(noToAll.quarter)} a quarter
            {noToAll.price !== undefined
              ? ` · token ${noToAll.price.toFixed(3)} sDAI`
              : ""}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-x-6 lg:justify-end">
        <MoreLink href="/quarters#default">What counts as default</MoreLink>
        <MoreLink href={SEER_MARKET_URL} external>
          LP or trade the tokens on Seer
        </MoreLink>
        <button
          type="button"
          onClick={download}
          className={cn(
            "text-link rounded-row inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium hover:underline",
            FOCUS_RING,
          )}
        >
          Download CSV <span aria-hidden="true">↓</span>
        </button>
        <MoreLink href="/api/v1/risk-pricing" external>
          Read these numbers from your code
        </MoreLink>
      </div>
    </section>
  );
};

export default BoardUnder;
