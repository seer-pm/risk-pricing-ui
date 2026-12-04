"use client";

import React, { useMemo } from "react";

import Link from "next/link";

import { assetHref, type BoardAsset, ratingRank } from "@/hooks/useBoardData";

import { MoreLink, SectionHead } from "@/components/infofi";

import { cn, formatPd } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

const MAX_ROWS = 12;

type Gap = {
  asset: BoardAsset;
  side: "safer" | "riskier";
  places: number;
  credoraPlaces: string;
  marketPlace: number;
};

/**
 * Rank the rated assets twice - by Credora letter (ties share a run of places)
 * and by the market's PD - and list those the market puts outside their
 * Credora run, by how many places.
 */
export const useMarketCredoraGaps = (assets: BoardAsset[]) =>
  useMemo(() => {
    const rated = assets.filter((a) => ratingRank(a.rating) >= 0);
    const unrated = assets.length - rated.length;
    const byRating = [...rated].sort(
      (a, b) => ratingRank(a.rating) - ratingRank(b.rating),
    );
    const run = new Map<string, [number, number]>();
    byRating.forEach((asset) => {
      const first = byRating.findIndex((a) => a.rating === asset.rating) + 1;
      const last =
        byRating.length -
        [...byRating].reverse().findIndex((a) => a.rating === asset.rating);
      run.set(asset.name, [first, last]);
    });
    const byMarket = [...rated].sort((a, b) => a.pd - b.pd);
    const gaps: Gap[] = [];
    let agree = 0;
    byMarket.forEach((asset, i) => {
      const place = i + 1;
      const [first, last] = run.get(asset.name)!;
      const credoraPlaces =
        first === last ? `place ${first}` : `places ${first}–${last}`;
      if (place < first)
        gaps.push({
          asset,
          side: "safer",
          places: first - place,
          credoraPlaces,
          marketPlace: place,
        });
      else if (place > last)
        gaps.push({
          asset,
          side: "riskier",
          places: place - last,
          credoraPlaces,
          marketPlace: place,
        });
      else agree += 1;
    });
    gaps.sort((a, b) => b.places - a.places || b.asset.pd - a.asset.pd);
    return { gaps, agree, unrated, ratedCount: rated.length };
  }, [assets]);

const MarketVsCredora: React.FC<{ assets: BoardAsset[] }> = ({ assets }) => {
  const { gaps, agree, unrated, ratedCount } = useMarketCredoraGaps(assets);
  if (ratedCount === 0) return null;
  const shown = gaps.slice(0, MAX_ROWS);
  const max = Math.max(1, ...shown.map((g) => g.places));
  const ticks = Array.from({ length: max }, (_, i) => i + 1);

  const bar = (g: Gap) => (
    <span
      className={cn(
        "block h-3 rounded-[2px]",
        g.side === "safer" ? "bg-[var(--risk-low)]" : "bg-[var(--risk-high)]",
      )}
      style={{ width: `${(g.places / max) * 100}%` }}
    />
  );

  return (
    <section aria-labelledby="rl-gap-h" className="mt-16">
      <SectionHead
        id="rl-gap-h"
        title="Where the market and Credora disagree."
        line={`Each rated asset is ranked twice: by its Credora letter and by the market's yearly PD. These are the ones the market places outside their Credora rank, by how many places.`}
      />
      {shown.length === 0 ? (
        <p className="text-fg-2 text-sm">
          The market orders every rated asset the way Credora does.
        </p>
      ) : (
        <div className="relative">
          <p
            className="text-fg-2 mb-2 grid grid-cols-2 text-xs"
            aria-hidden="true"
          >
            <span className="pr-4 text-right">← Market says safer</span>
            <span className="pl-4">Market says riskier →</span>
          </p>
          <ol className="grid gap-1">
            {shown.map((g) => (
              <li key={g.asset.name}>
                <Link
                  href={assetHref(g.asset.name)}
                  aria-label={`${g.asset.name}: Credora ${g.asset.rating}, ${g.credoraPlaces} of ${ratedCount}; market ${formatPd(g.asset.pd)}, place ${g.marketPlace}; ${g.places} ${g.places === 1 ? "place" : "places"} ${g.side} by the market`}
                  className={cn(
                    "hover:bg-surface-2 rounded-row grid min-h-8 grid-cols-2 items-center",
                    FOCUS_RING,
                  )}
                >
                  <span className="border-line flex items-center justify-end gap-2 border-r pr-2">
                    {g.side === "safer" ? (
                      <span className="relative flex w-1/2 justify-end">
                        {bar(g)}
                        <span
                          className="text-fg absolute top-1/2 -translate-y-1/2 pr-2 text-[13px] font-medium whitespace-nowrap"
                          style={{ right: `${(g.places / max) * 100}%` }}
                        >
                          {g.asset.name}
                        </span>
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-2 pl-2">
                    {g.side === "riskier" ? (
                      <span className="relative flex w-1/2">
                        {bar(g)}
                        <span
                          className="text-fg absolute top-1/2 -translate-y-1/2 pl-2 text-[13px] font-medium whitespace-nowrap"
                          style={{ left: `${(g.places / max) * 100}%` }}
                        >
                          {g.asset.name}
                        </span>
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <div
            className="text-fg-2 mt-2 grid grid-cols-2 font-mono text-[11px] tabular-nums"
            aria-hidden="true"
          >
            <span className="flex justify-end pr-2">
              <span className="relative h-4 w-1/2">
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute translate-x-1/2"
                    style={{ right: `${(t / max) * 100}%` }}
                  >
                    {t}
                  </span>
                ))}
              </span>
            </span>
            <span className="flex pl-2">
              <span className="relative h-4 w-1/2">
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute -translate-x-1/2"
                    style={{ left: `${(t / max) * 100}%` }}
                  >
                    {t}
                  </span>
                ))}
              </span>
            </span>
          </div>
          <p className="text-fg-2 mt-1 text-center text-xs">Places apart</p>
          <p className="text-fg-2 mt-3 flex flex-wrap justify-center gap-4 text-xs">
            <span>
              <b className="text-fg font-mono font-medium">{agree}</b> agree
            </span>
            {unrated > 0 ? (
              <span>
                <b className="text-fg font-mono font-medium">{unrated}</b>{" "}
                unrated
              </span>
            ) : null}
            {gaps.length > shown.length ? (
              <span>
                <b className="text-fg font-mono font-medium">
                  {gaps.length - shown.length}
                </b>{" "}
                more by one place
              </span>
            ) : null}
          </p>
        </div>
      )}
      {shown[0] ? (
        <MoreLink href={assetHref(shown[0].asset.name)} className="mt-2">
          {shown[0].asset.name}, the widest gap
        </MoreLink>
      ) : null}
    </section>
  );
};

export default MarketVsCredora;
