"use client";

import React from "react";

import Link from "next/link";

import { assetHref, type BoardAsset } from "@/hooks/useBoardData";

import { MoreLink, SectionHead, ZonePill } from "@/components/infofi";

import { cn, formatPd } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

/** 0.01% .. 100% on a log axis, as a share of the track. */
const logShare = (pd: number) =>
  Math.min(100, Math.max(0, ((Math.log10(Math.max(pd, 0.01)) + 2) / 4) * 100));

const Row: React.FC<{ asset: BoardAsset }> = ({ asset }) => (
  <li
    data-zone={asset.zone}
    className="grid grid-cols-[72px_minmax(0,1fr)_76px] items-center gap-3 md:grid-cols-[96px_minmax(0,1fr)_84px_96px_96px]"
  >
    <Link
      href={assetHref(asset.name)}
      className={cn(
        "text-fg rounded-row text-sm font-medium hover:underline",
        FOCUS_RING,
      )}
    >
      {asset.name}
    </Link>
    <span className="bg-grid relative h-2.5 overflow-hidden rounded-full">
      <i
        className="absolute inset-y-0 left-0 rounded-full bg-[var(--zc)]"
        style={{ width: `${logShare(asset.pd)}%` }}
      />
    </span>
    <b className="text-fg text-right font-mono text-sm font-medium tabular-nums">
      {formatPd(asset.pd)}
    </b>
    <span className="max-md:hidden">
      <ZonePill zone={asset.zone} />
    </span>
    <span className="text-fg-2 text-xs max-md:hidden">
      {asset.rating ? `Credora ${asset.rating}` : "Not rated"}
    </span>
  </li>
);

const RiskEnds: React.FC<{ assets: BoardAsset[] }> = ({ assets }) => {
  const sorted = [...assets].sort((a, b) => b.pd - a.pd);
  const riskiest = sorted.slice(0, 3);
  const safest = sorted.slice(-3);
  return (
    <section aria-labelledby="rl-ends-h" className="mt-16">
      <SectionHead id="rl-ends-h" title="Riskiest and safest." />
      <p className="text-fg-2 mt-2 mb-2 text-xs">Riskiest</p>
      <ol className="grid gap-2">
        {riskiest.map((asset) => (
          <Row key={asset.name} asset={asset} />
        ))}
      </ol>
      <p className="text-fg-2 mt-5 mb-2 text-xs">Safest</p>
      <ol className="grid gap-2">
        {safest.map((asset) => (
          <Row key={asset.name} asset={asset} />
        ))}
      </ol>
      <div
        className="text-fg-2 mt-3 grid grid-cols-[72px_minmax(0,1fr)_76px] gap-3 font-mono text-[11px] md:grid-cols-[96px_minmax(0,1fr)_84px_96px_96px]"
        aria-hidden="true"
      >
        <span />
        <span className="relative h-4">
          {[0.01, 0.1, 1, 10].map((t) => (
            <span
              key={t}
              className="absolute -translate-x-1/2 first:translate-x-0"
              style={{ left: `${logShare(t)}%` }}
            >
              {t}%
            </span>
          ))}
        </span>
      </div>
      <p className="text-fg-2 mt-1 text-xs md:pl-[108px]">
        Yearly chance of default, log scale
      </p>
      {riskiest[0] ? (
        <MoreLink href={assetHref(riskiest[0].name)} className="mt-2">
          {riskiest[0].name}, the riskiest
        </MoreLink>
      ) : null}
    </section>
  );
};

export default RiskEnds;
