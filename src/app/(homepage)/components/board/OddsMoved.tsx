"use client";

import React, { useMemo } from "react";

import { SectionHead } from "@/components/infofi";
import LineChart from "@/components/infofi/LineChart";

import type { RiskPricingHistory } from "@/utils/riskPricingSnapshot";

/** The chance that at least one listed asset defaults, over the market's life. */
const OddsMoved: React.FC<{
  history?: RiskPricingHistory;
  assetCount: number;
  isLoading?: boolean;
  isError?: boolean;
}> = ({ history, assetCount, isLoading, isError }) => {
  const points = useMemo(
    () =>
      history
        ? history.times
            .map((t, i) => ({
              t,
              v: (1 - history.noToAll.probability[i]) * 100,
            }))
            .filter((p) => Number.isFinite(p.v))
        : [],
    [history],
  );

  return (
    <section aria-labelledby="rl-odds-h" className="mt-16">
      <SectionHead
        id="rl-odds-h"
        title="How the odds moved in Q3 2026."
        line={`Chance that at least one of the ${assetCount} assets defaults within a year, from the No To All price, every ${history ? history.intervalSeconds / 3600 : 4} hours since the market opened.`}
      />
      <div className="rounded-panel p-4 shadow-[inset_0_0_0_1px_var(--border)]">
        {points.length > 1 ? (
          <LineChart
            ariaLabel="Chance at least one asset defaults within a year, over time"
            series={[
              {
                key: "any",
                label: "Any defaults",
                color: "var(--text)",
                points,
              },
            ]}
            markChanges={points.length < 400}
            height={240}
          />
        ) : (
          <p className="text-fg-2 flex h-40 items-center justify-center text-sm">
            {isError
              ? "Could not load the price history."
              : isLoading
                ? "Loading the price history…"
                : "Not enough price history yet to chart."}
          </p>
        )}
      </div>
    </section>
  );
};

export default OddsMoved;
