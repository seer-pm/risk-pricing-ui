"use client";

import React, { useCallback, useMemo, useState } from "react";

import { Button } from "@kleros/ui-components-library";

import {
  type BoardAsset,
  RATING_ORDER,
  ratingRank,
  useBoardData,
  type ZoneId,
  ZONES,
} from "@/hooks/useBoardData";

import { MoreLink, ReadAt, Segmented, SectionHead } from "@/components/infofi";
import Loader from "@/components/Loader";

import Header from "../Header";
import {
  ASSET_CATEGORIES,
  type AssetCategoryId,
} from "../RiskPricing/constants";

import AssetTable from "./AssetTable";
import BoardUnder from "./BoardUnder";
import MarketVsCredora from "./MarketVsCredora";
import OddsMoved from "./OddsMoved";
import RiskEnds from "./RiskEnds";
import RiskFigure from "./RiskFigure";
import Ticker from "./Ticker";

const fmtDay = (t: number) =>
  new Date(t * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/**
 * The board: InfoFi's first screen answers "how likely is each asset to
 * default this year?" before anything asks the reader to trade. Predicting is
 * one step in, on /predict.
 */
const Board: React.FC = () => {
  const { market, credora, history, assets, noToAll } = useBoardData();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AssetCategoryId | "all">("all");
  const [zone, setZone] = useState<ZoneId | "all">("all");
  const [rating, setRating] = useState<string>("any");

  const matches = useCallback(
    (asset: BoardAsset) =>
      (!query ||
        asset.name.toLowerCase().includes(query.trim().toLowerCase())) &&
      (category === "all" || asset.category === category) &&
      (zone === "all" || asset.zone === zone) &&
      (rating === "any" ||
        (rating === "none"
          ? ratingRank(asset.rating) < 0
          : asset.rating === rating)),
    [query, category, zone, rating],
  );

  const shown = useMemo(() => assets?.filter(matches) ?? [], [assets, matches]);

  const ratingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    assets?.forEach((a) => {
      const key = ratingRank(a.rating) < 0 ? "none" : a.rating!;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [assets]);

  const openedAt = history.data?.times[0];
  const changeLabel = openedAt ? `Since ${fmtDay(openedAt)}` : undefined;

  return (
    <>
      {assets ? (
        <Ticker
          assets={assets}
          openedLabel={openedAt ? fmtDay(openedAt) : undefined}
        />
      ) : (
        <div className="border-line h-[42px] border-y" />
      )}
      <div className="rl-main mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
        <Header assetCount={assets?.length} />

        {market.isError ? (
          <div className="border-line rounded-panel mt-8 flex h-96 w-full flex-col items-center justify-center gap-4 border border-dashed px-4 text-center">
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
              isLoading={market.isRefetching}
              text="Try again"
              onPress={() => market.refetch()}
            />
          </div>
        ) : !assets ? (
          <div className="flex h-96 w-full items-center justify-center">
            <Loader />
          </div>
        ) : (
          <>
            {/* Filters: shared by the figure and the table */}
            <div className="mt-6 mb-6 flex flex-wrap items-end gap-x-4 gap-y-3">
              <div className="grid min-w-0 flex-[1_1_260px] gap-1.5 md:max-w-[340px]">
                <label htmlFor="rl-find" className="text-fg-2 text-xs">
                  Find an asset
                </label>
                <div className="bg-surface rounded-card flex h-11 items-center gap-2 px-3 shadow-[inset_0_0_0_1px_var(--input-border)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)]">
                  <svg
                    viewBox="0 0 24 24"
                    className="text-fg-2 size-5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="m16 16 4 4" />
                  </svg>
                  <input
                    id="rl-find"
                    type="search"
                    autoComplete="off"
                    spellCheck={false}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="USDS, stETH, cbBTC…"
                    className="text-fg placeholder:text-fg-3 h-full min-w-0 flex-1 border-0 bg-transparent text-base outline-none"
                  />
                </div>
              </div>
              <div className="grid min-w-0 gap-1.5">
                <span className="text-fg-2 text-xs">Category</span>
                <Segmented
                  label="Category"
                  value={category}
                  onChange={setCategory}
                  options={[
                    { value: "all", label: "All" },
                    ...ASSET_CATEGORIES.map(({ id, label }) => ({
                      value: id,
                      label: label.replace(" Based", ""),
                    })),
                  ]}
                />
              </div>
              <div className="grid min-w-0 gap-1.5">
                <span className="text-fg-2 text-xs">Zone</span>
                <Segmented
                  label="Zone"
                  value={zone}
                  onChange={setZone}
                  options={[
                    { value: "all", label: "All" },
                    ...ZONES.map(({ id, label }) => ({ value: id, label })),
                  ]}
                />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="rl-rating" className="text-fg-2 text-xs">
                  Credora
                </label>
                <select
                  id="rl-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="bg-surface text-fg rounded-card h-11 min-w-[150px] cursor-pointer px-3 text-sm shadow-[inset_0_0_0_1px_var(--input-border)] outline-none focus:shadow-[inset_0_0_0_2px_var(--focus)]"
                >
                  <option value="any">Any rating</option>
                  {RATING_ORDER.filter((r) => ratingCounts.has(r)).map((r) => (
                    <option key={r} value={r}>
                      {r} ({ratingCounts.get(r)})
                    </option>
                  ))}
                  {ratingCounts.has("none") ? (
                    <option value="none">
                      Not rated ({ratingCounts.get("none")})
                    </option>
                  ) : null}
                </select>
              </div>
            </div>

            <RiskFigure
              assets={assets}
              matches={matches}
              shownCount={shown.length}
              category={category}
              onCategory={setCategory}
              noToAll={noToAll}
              footer={
                <p className="text-fg-2 mt-4 flex flex-wrap items-center gap-2 text-xs">
                  Market prices from the pools on Gnosis, solved into yearly
                  PDs.{" "}
                  {credora.isError
                    ? "Credora ratings could not be loaded."
                    : "Ratings from Credora."}
                  <ReadAt at={market.dataUpdatedAt} />
                </p>
              }
            />

            <MarketVsCredora assets={assets} />
            <RiskEnds assets={assets} />

            <section
              aria-labelledby="rl-list-h"
              className="mt-16 scroll-mt-24"
              id="all"
            >
              <SectionHead
                id="rl-list-h"
                title={`All ${assets.length} assets.`}
                aside={
                  shown.length !== assets.length ? (
                    <span className="text-fg-2 text-xs">
                      {shown.length} match the filters above
                    </span>
                  ) : undefined
                }
              />
              <AssetTable assets={shown} changeLabel={changeLabel} />
            </section>

            <OddsMoved
              history={history.data}
              assetCount={assets.length}
              isLoading={history.isLoading}
              isError={history.isError}
            />

            <BoardUnder
              noToAll={
                noToAll
                  ? {
                      pd: noToAll.pd,
                      quarter: noToAll.quarter,
                      price: noToAll.outcome.price,
                    }
                  : undefined
              }
              assetCount={assets.length}
            />

            <section className="bg-surface shadow-elev rounded-panel mt-16 flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <h2 className="text-fg text-[1.1875rem] font-medium">
                  Think the market has one wrong?
                </h2>
                <p className="text-fg-2 mt-1 max-w-[62ch] text-sm">
                  Move any asset to where you think it belongs. One trade wallet
                  carries every estimate in a single transaction.
                </p>
              </div>
              <MoreLink href="/predict">Set your estimates</MoreLink>
            </section>
          </>
        )}
      </div>
    </>
  );
};

export default Board;
