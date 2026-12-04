"use client";

import React, { useMemo, useState } from "react";

import { type BoardAsset } from "@/hooks/useBoardData";

import { Segmented } from "@/components/infofi";

import { cn } from "@/utils";
import { yearlyToQuarterly } from "@/utils/impliedProbsCore";

import { FOCUS_RING } from "@/consts/styles";

import type { AssetCategoryId } from "../RiskPricing/constants";
import { ASSET_CATEGORIES, buildAssetColorMap } from "../RiskPricing/constants";
import MarketEstimateRisk from "../RiskPricing/MarketEstimateRisk";

import AssetChips from "./AssetChips";
import RatingScatter, { type GroupBy } from "./RatingScatter";

type View = "scatter" | "bars";

/**
 * The board's main figure. "By rating" is InfoFi's scatter; "Bars" is the
 * app's own log-scale risk bars with annual and quarterly PD, which the
 * redesign keeps as a second view. The multi-asset chart over time lives on
 * the History page.
 */
const RiskFigure: React.FC<{
  assets: BoardAsset[];
  matches: (asset: BoardAsset) => boolean;
  shownCount: number;
  category: AssetCategoryId | "all";
  onCategory: (category: AssetCategoryId | "all") => void;
  footer?: React.ReactNode;
  noToAll?: { pd: number; quarter: number };
}> = ({
  assets,
  matches,
  shownCount,
  category,
  onCategory,
  footer,
  noToAll,
}) => {
  const [view, setView] = useState<View>("scatter");
  const [groupBy, setGroupBy] = useState<GroupBy>("rating");
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const ordered = useMemo(
    () =>
      ASSET_CATEGORIES.flatMap(({ id }) =>
        assets.filter((a) => a.category === id),
      ),
    [assets],
  );
  const colorOf = useMemo(
    () => buildAssetColorMap(ordered.map((a) => a.name)),
    [ordered],
  );
  const barAssets = useMemo(
    () =>
      ordered
        .filter((a) => matches(a) && !hidden.has(a.name))
        .map((a) => ({
          symbol: a.name,
          risk: a.pd,
          quarterlyRisk: yearlyToQuarterly(a.pd / 100) * 100,
        })),
    [ordered, matches, hidden],
  );

  return (
    <figure
      aria-labelledby="rl-fig-t"
      className="rounded-panel bg-canvas m-0 p-6 shadow-[inset_0_0_0_1px_var(--border)] max-md:bg-transparent max-md:p-0 max-md:pt-4 max-md:shadow-none"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="rl-fig-t" className="text-fg text-[1.1875rem] font-medium">
            {view === "scatter"
              ? groupBy === "rating"
                ? "Default risk by Credora rating"
                : "Default risk by category"
              : "Default risk, every asset"}
          </h2>
          <p
            className="text-fg-2 mt-0.5 text-[13px] tabular-nums"
            aria-live="polite"
          >
            {shownCount} of {assets.length} assets
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          {view === "scatter" ? (
            <div className="grid gap-1.5">
              <span className="text-fg-2 text-xs">Group by</span>
              <Segmented
                label="Group by"
                value={groupBy}
                onChange={setGroupBy}
                options={[
                  { value: "rating", label: "Rating" },
                  { value: "category", label: "Category" },
                ]}
              />
            </div>
          ) : null}
          <div className="grid gap-1.5">
            <span className="text-fg-2 text-xs">View</span>
            <Segmented
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: "scatter", label: "By rating" },
                { value: "bars", label: "Bars" },
              ]}
            />
          </div>
        </div>
      </div>

      {view === "scatter" ? (
        <>
          <ul
            aria-label="Dot colour is the asset category"
            className="mt-3 flex flex-wrap justify-end gap-x-2 max-md:justify-start"
          >
            {ASSET_CATEGORIES.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  data-cat={id}
                  aria-pressed={category === id}
                  onClick={() => onCategory(category === id ? "all" : id)}
                  className={cn(
                    "text-fg rounded-row inline-flex min-h-9 cursor-pointer items-center gap-2 px-2 text-[13px] transition",
                    category === id ? "bg-surface-2" : "hover:bg-surface-2",
                    category !== "all" && category !== id && "opacity-45",
                    FOCUS_RING,
                  )}
                >
                  <i
                    aria-hidden="true"
                    className="size-3 rounded-full bg-[var(--cc)] shadow-[0_0_0_2px_var(--surface)]"
                  />
                  {label.replace("Based", "based")}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2">
            <RatingScatter
              assets={assets}
              matches={matches}
              groupBy={groupBy}
            />
          </div>
        </>
      ) : (
        <div className="mt-4 flex flex-col gap-6">
          <AssetChips
            symbols={ordered.filter(matches).map((a) => a.name)}
            hidden={hidden}
            colorOf={colorOf}
            onToggle={(symbol) =>
              setHidden((prev) => {
                const next = new Set(prev);
                if (next.has(symbol)) next.delete(symbol);
                else next.add(symbol);
                return next;
              })
            }
            onToggleAll={() => {
              const shown = ordered.filter(matches).map((a) => a.name);
              setHidden((prev) =>
                shown.every((s) => prev.has(s)) ? new Set() : new Set(shown),
              );
            }}
          />
          <MarketEstimateRisk
            assets={barAssets}
            colorOf={colorOf}
            noToAllProbability={noToAll?.pd}
            noToAllQuarterlyProbability={noToAll?.quarter}
          />
        </div>
      )}
      {footer}
    </figure>
  );
};

export default RiskFigure;
