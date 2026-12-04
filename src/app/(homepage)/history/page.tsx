"use client";

import { useMemo } from "react";

import { useBoardData } from "@/hooks/useBoardData";

import { MoreLink, SectionHead } from "@/components/infofi";
import LineChart from "@/components/infofi/LineChart";
import Loader from "@/components/Loader";

import { yearlyToQuarterly } from "@/utils/impliedProbsCore";

import MarketEstimate from "../components/MarketEstimate";
import { NO_TO_ALL_COLOR } from "../components/RiskPricing/constants";

/**
 * History: every asset's PD over the market's life (the app's own "Over time"
 * chart, solved in the browser, with its category and asset pickers), and the
 * No To All price that every asset moves.
 */
export default function History() {
  const { market, history, sortedOutcomes, noToAll } = useBoardData();

  const noToAllPoints = useMemo(
    () =>
      history.data
        ? history.data.times
            .map((t, i) => ({
              t,
              v: history.data!.noToAll.probability[i] * 100,
            }))
            .filter((p) => Number.isFinite(p.v))
        : [],
    [history.data],
  );

  return (
    <div className="rl-main mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
      <h1 className="text-fg text-[2.5rem] leading-tight font-medium tracking-[-0.02em] max-md:text-[2.0625rem]">
        How the risk moved.
      </h1>
      <p className="text-fg-2 mt-3 max-w-[62ch] text-base">
        Each asset&apos;s yearly chance of default, solved from the pool prices
        every four hours since the market opened. Pick a category or any assets
        to compare; hover a chip to pick out its line.
      </p>

      <section
        aria-label="Default risk over time"
        className="bg-surface shadow-elev rounded-panel mt-8 p-4 md:p-6"
      >
        {market.isError ? (
          <p className="text-fg-2 flex h-60 items-center justify-center text-sm">
            Couldn&apos;t load market data.
          </p>
        ) : sortedOutcomes ? (
          <MarketEstimate
            initialView="overTime"
            title="Default risk over time"
            assets={sortedOutcomes.slice(0, -2).map((outcome) => ({
              symbol: outcome.outcome,
              risk: outcome.probability * 100,
              quarterlyRisk: yearlyToQuarterly(outcome.probability) * 100,
            }))}
            noToAllProbability={noToAll?.pd}
            noToAllQuarterlyProbability={noToAll?.quarter}
          />
        ) : (
          <div className="flex h-96 items-center justify-center">
            <Loader />
          </div>
        )}
      </section>

      <section aria-labelledby="rl-nta-h" className="mt-16">
        <SectionHead
          id="rl-nta-h"
          title="No To All."
          line="The chance that none of the listed assets defaults within a year. Every asset's price moves it, so it is the market's view of the whole list at once."
        />
        <div className="rounded-panel p-4 shadow-[inset_0_0_0_1px_var(--border)]">
          {noToAllPoints.length > 1 ? (
            <LineChart
              ariaLabel="No To All, yearly chance no asset defaults, over time"
              series={[
                {
                  key: "nta",
                  label: "No To All",
                  color: NO_TO_ALL_COLOR,
                  points: noToAllPoints,
                },
              ]}
              height={240}
            />
          ) : (
            <p className="text-fg-2 flex h-40 items-center justify-center text-sm">
              {history.isError
                ? "Could not load the price history."
                : history.isLoading
                  ? "Loading the price history…"
                  : "Not enough price history yet to chart."}
            </p>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <MoreLink href="/api/v1/risk-pricing/history" external>
            The same history as JSON
          </MoreLink>
          <MoreLink href="/">Back to the board</MoreLink>
        </div>
      </section>
    </div>
  );
}
