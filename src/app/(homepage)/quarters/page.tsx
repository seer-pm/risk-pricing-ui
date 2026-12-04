"use client";

import { useMemo } from "react";

import Link from "next/link";

import { assetHref, useBoardData } from "@/hooks/useBoardData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";

import {
  CategoryDot,
  MoreLink,
  ReadAt,
  SectionHead,
  ZonePill,
} from "@/components/infofi";
import Loader from "@/components/Loader";

import { cn, formatPd } from "@/utils";

import { endTime } from "@/consts/markets";
import { FOCUS_RING } from "@/consts/styles";

import { SEER_MARKET_URL } from "../components/board/BoardUnder";
import { DefaultDisclosure } from "../components/board/definition";
import {
  MarketQuestion,
  QuarterSwitch,
  ResolvedBanner,
  tradingEnds,
} from "../components/Header";
import { sortAssetsByCategory } from "../components/RiskPricing/constants";

const fmtDate = (t: number) =>
  new Date(t * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="bg-surface shadow-elev rounded-card p-4">
    <dt className="text-fg-2 text-xs">{label}</dt>
    <dd className="text-fg mt-1 text-base font-medium">{children}</dd>
  </div>
);

/** Quarters: one market per quarter. Q3 2026 is the only one so far. */
export default function Quarters() {
  const { market, history, assets, noToAll } = useBoardData();
  const { isResolved, isLoading: isLoadingResolution } =
    useRiskMarketResolution();
  const ended = Date.now() / 1000 > endTime;

  const rows = useMemo(
    () => (assets ? sortAssetsByCategory(assets, (a) => a.name) : []),
    [assets],
  );

  return (
    <div className="rl-main mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
      <div className="flex items-start justify-between gap-6 max-md:flex-col max-md:gap-4">
        <div>
          <p className="text-fg-2 text-sm">Quarter</p>
          <h1 className="text-fg text-[2.5rem] leading-tight font-medium tracking-[-0.02em] max-md:text-[2.0625rem]">
            Q3 2026
          </h1>
        </div>
        <QuarterSwitch />
      </div>
      <MarketQuestion className="mt-4" />

      <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Price history since">
          {history.data?.times[0]
            ? fmtDate(history.data.times[0])
            : "–"}
        </Fact>
        <Fact label={ended ? "Trading ended" : "Trading ends"}>
          <span className="text-sm">{tradingEnds()}</span>
        </Fact>
        <Fact label="Answer">
          {isLoadingResolution
            ? "–"
            : isResolved
              ? "Resolved"
              : ended
                ? "Waiting on Reality.eth"
                : "After trading ends"}
        </Fact>
        <Fact label="Outcomes">
          {assets ? `${assets.length} assets + No To All` : "–"}
        </Fact>
      </dl>

      <div className="mt-4">
        <ResolvedBanner />
      </div>

      <section aria-label="Any default" className="mt-10">
        <p className="text-fg-2 text-[13px]">
          Chance at least one of the {assets?.length ?? ""} defaults within a
          year
        </p>
        <p className="text-fg my-1 font-mono text-[2.0625rem] tabular-nums">
          {noToAll ? formatPd(100 - noToAll.pd) : "–"}
        </p>
        {noToAll ? (
          <p className="text-fg-2 text-[13px]">
            In the quarter: {formatPd(100 - noToAll.quarter)}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="rl-q-list" className="mt-16">
        <SectionHead
          id="rl-q-list"
          title="Every outcome in the market."
          aside={<ReadAt at={market.dataUpdatedAt} />}
          line="An outcome token pays out if its asset defaults in the quarter. Its price is the market's chance of that; solved together, the prices give each asset's yearly and quarterly PD."
        />
        {!assets ? (
          <div className="flex h-60 items-center justify-center">
            <Loader />
          </div>
        ) : (
          <div className="rounded-panel overflow-x-auto shadow-[inset_0_0_0_1px_var(--border)]">
            <table className="[&_td]:border-line w-full text-[13px] tabular-nums [&_td]:h-10 [&_td]:border-b [&_td]:px-3 [&_td]:whitespace-nowrap [&_th]:h-10 [&_th]:px-3 [&_th]:text-left [&_th]:font-medium [&_th]:whitespace-nowrap">
              <caption className="sr-only">
                Every outcome of the Q3 2026 market
              </caption>
              <thead className="text-fg-2 border-line border-b text-xs">
                <tr>
                  <th scope="col">Outcome</th>
                  <th scope="col" className="text-right!">
                    Per year
                  </th>
                  <th scope="col" className="text-right!">
                    Per quarter
                  </th>
                  <th scope="col" className="text-right!">
                    Token price
                  </th>
                  <th scope="col">Zone</th>
                  <th scope="col">Credora</th>
                </tr>
              </thead>
              <tbody className="bg-surface">
                {rows.map((asset) => (
                  <tr key={asset.name} className="hover:bg-surface-2">
                    <td>
                      <Link
                        href={assetHref(asset.name)}
                        className={cn(
                          "text-fg rounded-row inline-flex min-h-9 items-center gap-2 font-medium hover:underline",
                          FOCUS_RING,
                        )}
                      >
                        <CategoryDot category={asset.category} />
                        {asset.name}
                      </Link>
                    </td>
                    <td className="text-fg text-right font-mono">
                      {formatPd(asset.pd)}
                    </td>
                    <td className="text-fg-2 text-right font-mono">
                      {formatPd(asset.pdQuarter)}
                    </td>
                    <td className="text-fg-2 text-right font-mono">
                      {asset.price.toFixed(4)}
                    </td>
                    <td>
                      <ZonePill zone={asset.zone} />
                    </td>
                    <td className={asset.rating ? "text-fg" : "text-fg-2"}>
                      {asset.rating ?? "Not rated"}
                    </td>
                  </tr>
                ))}
                {noToAll ? (
                  <tr className="[&_td]:border-b-0">
                    <td className="text-fg font-medium">
                      No To All{" "}
                      <span className="text-fg-2 font-normal">
                        (no asset defaults)
                      </span>
                    </td>
                    <td className="text-fg text-right font-mono">
                      {formatPd(noToAll.pd)}
                    </td>
                    <td className="text-fg-2 text-right font-mono">
                      {formatPd(noToAll.quarter)}
                    </td>
                    <td className="text-fg-2 text-right font-mono">
                      {noToAll.outcome.price.toFixed(4)}
                    </td>
                    <td />
                    <td />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-16 grid gap-4">
        <DefaultDisclosure id="default" />
        <div className="flex flex-wrap gap-x-6">
          <MoreLink href={SEER_MARKET_URL} external>
            The market on Seer
          </MoreLink>
          <MoreLink href="/history">How the risk moved</MoreLink>
          <MoreLink href="/predict">Set your estimates</MoreLink>
        </div>
      </section>
    </div>
  );
}
