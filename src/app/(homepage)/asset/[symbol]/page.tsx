"use client";

import { useMemo } from "react";

import { Button } from "@kleros/ui-components-library";
import Link from "next/link";
import { useParams } from "next/navigation";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import {
  TradeWalletProvider,
  useTradeWallet,
} from "@/context/TradeWalletContext";
import { assetHref, type BoardAsset, useBoardData } from "@/hooks/useBoardData";
import { useHasPredictions } from "@/hooks/useHasPredictions";
import { RiskPricingOutcome } from "@/hooks/useMarketData";

import {
  CategoryDot,
  formatPp,
  MoreLink,
  ReadAt,
  SectionHead,
  ZonePill,
} from "@/components/infofi";
import LineChart from "@/components/infofi/LineChart";
import Loader from "@/components/Loader";

import { cn, formatPd } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

import { DefaultDisclosure } from "../../components/board/definition";
import PredictionsCsvButton from "../../components/ParticipateSection/CsvUpload/PredictionsCsvButton";
import PredictAll from "../../components/PredictAll";
import AssetHeaderValue from "../../components/RiskPricing/AssetHeaderValue";
import Details from "../../components/RiskPricing/Details";
import PositionValue from "../../components/RiskPricing/PositionValue";
import PredictionSlider from "../../components/RiskPricing/PredictionSlider";

const Stat: React.FC<{
  label: string;
  children: React.ReactNode;
  className?: string;
}> = ({ label, children, className }) => (
  <div className={className}>
    <dt className="text-fg-2 text-xs">{label}</dt>
    <dd className="text-fg mt-0.5 font-mono text-base tabular-nums">
      {children}
    </dd>
  </div>
);

/** The estimate panel: this asset's slider and Predict, in one trade wallet. */
const EstimatePanel: React.FC<{
  outcome: RiskPricingOutcome;
  outcomes?: RiskPricingOutcome[];
}> = ({ outcome, outcomes }) => {
  const { tradeExecutor } = useTradeWallet();
  const hasPredictions = useHasPredictions(outcomes);
  const resetRiskPredictions = useRiskPredictionStore(
    (state) => state.resetRiskPredictions,
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-fg text-base font-medium">Your estimate</h2>
        <AssetHeaderValue outcome={outcome} />
      </div>
      <p className="text-fg-2 text-sm">
        Drag to the yearly default risk you believe. Estimates for other assets
        you set on Predict go in the same transaction.
      </p>
      {/* The zone names collide at this width; the zone pill and the
          coloured markers carry the same information. */}
      <div className="pt-6 pb-2 [&_.rl-zone-label]:hidden">
        <PredictionSlider outcome={outcome} />
      </div>
      {tradeExecutor ? (
        <PositionValue outcome={outcome} tradeExecutor={tradeExecutor} />
      ) : null}
      {hasPredictions ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            small
            text="Reset Predictions"
            onPress={resetRiskPredictions}
          />
          <PredictionsCsvButton text="Export Predictions" />
        </div>
      ) : null}
      <PredictAll enabled={hasPredictions} />
    </div>
  );
};

const Neighbour: React.FC<{ asset?: BoardAsset; label: string }> = ({
  asset,
  label,
}) =>
  asset ? (
    <Link
      href={assetHref(asset.name)}
      className={cn(
        "bg-surface shadow-elev hover:shadow-elev-hover rounded-card grid gap-1 p-4 transition-shadow",
        FOCUS_RING,
      )}
    >
      <span className="text-fg-2 text-xs">{label}</span>
      <span className="flex items-center justify-between gap-3">
        <b className="text-fg text-base font-medium">{asset.name}</b>
        <span className="text-fg font-mono text-sm">{formatPd(asset.pd)}</span>
      </span>
      <ZonePill zone={asset.zone} className="w-fit" />
    </Link>
  ) : (
    <span />
  );

export default function AssetPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol ?? "");
  const { market, history, assets } = useBoardData();

  const asset = assets?.find(
    (a) => a.name.toLowerCase() === symbol.toLowerCase(),
  );

  const byRisk = useMemo(
    () => (assets ? [...assets].sort((a, b) => b.pd - a.pd) : []),
    [assets],
  );
  const at = asset ? byRisk.indexOf(asset) : -1;
  const riskier = at > 0 ? byRisk[at - 1] : undefined;
  const safer = at >= 0 ? byRisk[at + 1] : undefined;

  const series = useMemo(() => {
    if (!asset || !history.data) return [];
    const row = history.data.assets.find(
      (a) => a.index === asset.outcome.outcomeIndex,
    );
    if (!row) return [];
    return history.data.times
      .map((t, i) => ({ t, v: row.pdYearly[i] * 100 }))
      .filter((p) => Number.isFinite(p.v));
  }, [asset, history.data]);

  if (market.isError) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-16 text-center md:px-8">
        <p className="text-fg text-base font-medium">
          Couldn&apos;t load market data
        </p>
        <MoreLink href="/">Back to the board</MoreLink>
      </div>
    );
  }
  if (!assets) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader />
      </div>
    );
  }
  if (!asset) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-8">
        <h1 className="text-fg text-[2.0625rem] font-medium">
          No asset called &ldquo;{symbol}&rdquo;.
        </h1>
        <p className="text-fg-2 mt-2">
          This market lists {assets.length} assets.
        </p>
        <MoreLink href="/#all">See them all</MoreLink>
      </div>
    );
  }

  const outcome = asset.outcome;

  return (
    <div className="rl-main mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8">
      <nav aria-label="Breadcrumb" className="text-fg-2 text-sm">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link
              href="/"
              className={cn(
                "rounded-row hover:text-fg hover:underline",
                FOCUS_RING,
              )}
            >
              Board
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>{asset.categoryLabel}</li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-fg">
            {asset.name}
          </li>
        </ol>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-fg text-[3.25rem] leading-none font-medium tracking-[-0.02em] max-md:text-[2.5rem]">
              {asset.name}
            </h1>
            <span className="text-fg-2 inline-flex items-center gap-2 text-sm">
              <CategoryDot category={asset.category} />
              {asset.categoryLabel}
            </span>
            <ZonePill zone={asset.zone} />
            <a
              href="#estimate"
              className={cn(
                "text-link rounded-row ml-auto inline-flex min-h-11 items-center text-sm font-medium hover:underline lg:hidden",
                FOCUS_RING,
              )}
            >
              Your estimate <span aria-hidden="true">&nbsp;↓</span>
            </a>
          </header>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <section
              aria-labelledby="rl-mkt-h"
              className="bg-surface shadow-elev rounded-panel p-5"
            >
              <h2 id="rl-mkt-h" className="text-fg-2 text-sm">
                Market estimate
              </h2>
              <p
                className="my-1 font-mono text-[2.5rem] leading-tight text-[var(--zc)] tabular-nums"
                data-zone={asset.zone}
              >
                {formatPd(asset.pd)}
              </p>
              <p className="text-fg-2 text-sm">chance of default in a year</p>
              <dl className="border-line mt-4 grid grid-cols-3 gap-3 border-t pt-4">
                <Stat label="Per quarter">{formatPd(asset.pdQuarter)}</Stat>
                <Stat label="Riskiest">
                  #{asset.riskRank}
                  <span className="text-fg-2 text-xs"> of {assets.length}</span>
                </Stat>
                <Stat label="Token price">{asset.price.toFixed(4)}</Stat>
              </dl>
              {asset.change !== undefined ? (
                <p className="text-fg-2 mt-3 text-xs">
                  {formatPp(asset.change)} since the first price (
                  {formatPd(asset.pdAtOpen!)})
                </p>
              ) : null}
            </section>
            <section
              aria-labelledby="rl-cr-h"
              className="bg-surface shadow-elev rounded-panel p-5"
            >
              <h2 id="rl-cr-h" className="text-fg-2 text-sm">
                Credora rating
              </h2>
              <p className="text-fg my-1 text-[2.5rem] leading-tight font-medium">
                {asset.rating ?? "Not rated"}
              </p>
              <p className="text-fg-2 text-sm">
                {asset.credora?.avg_risk_score !== undefined &&
                asset.credora?.avg_risk_score !== null
                  ? `Average risk score ${asset.credora.avg_risk_score}`
                  : asset.rating
                    ? "Rated by Credora"
                    : "Credora does not rate this asset yet"}
              </p>
            </section>
          </div>

          <section aria-labelledby="rl-since-h" className="mt-12">
            <SectionHead
              id="rl-since-h"
              title="Since the market opened."
              aside={<ReadAt at={history.dataUpdatedAt} label="History read" />}
              line="The yearly PD solved from the pool prices every four hours, over the risk zones."
            />
            <div className="rounded-panel p-4 shadow-[inset_0_0_0_1px_var(--border)]">
              {series.length > 1 ? (
                <LineChart
                  ariaLabel={`${asset.name} yearly default risk over time`}
                  series={[
                    {
                      key: asset.name,
                      label: asset.name,
                      color: "var(--text)",
                      points: series,
                    },
                  ]}
                  zones
                  minSpan={2}
                  height={260}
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
          </section>

          <section aria-labelledby="rl-detail-h" className="mt-12">
            <SectionHead id="rl-detail-h" title="Credora's breakdown." />
            <div className="bg-surface shadow-elev rounded-panel p-4 md:p-6">
              <Details outcome={outcome} />
            </div>
          </section>

          <div className="mt-12">
            <DefaultDisclosure />
          </div>

          <section
            aria-label="Neighbours"
            className="mt-12 grid gap-3 sm:grid-cols-2"
          >
            <Neighbour asset={riskier} label="Next riskier" />
            <Neighbour asset={safer} label="Next safer" />
          </section>
        </div>

        <aside
          id="estimate"
          aria-label="Your estimate"
          className="scroll-mt-20 lg:sticky lg:top-24 lg:self-start"
        >
          <div className="bg-surface shadow-elev rounded-panel p-5">
            <TradeWalletProvider>
              <EstimatePanel
                outcome={outcome}
                outcomes={market.data?.outcomes}
              />
            </TradeWalletProvider>
          </div>
          <MoreLink href="/predict" className="mt-2">
            Set every asset at once
          </MoreLink>
        </aside>
      </div>
    </div>
  );
}
