"use client";

import React, { useMemo } from "react";

import Link from "next/link";

import { assetHref, type BoardAsset } from "@/hooks/useBoardData";

import { formatPp } from "@/components/infofi";

import { formatPd } from "@/utils";

/**
 * Every asset's yearly PD, riskiest first, scrolling under the top bar. The
 * list is drawn twice so the loop is seamless; the copy is hidden from
 * assistive tech. Hover or focus pauses it; reduced motion turns it into a
 * plain scroller.
 */
const Ticker: React.FC<{ assets: BoardAsset[]; openedLabel?: string }> = ({
  assets,
  openedLabel,
}) => {
  const sorted = useMemo(
    () => [...assets].sort((a, b) => b.pd - a.pd),
    [assets],
  );

  const list = (copy: boolean) => (
    <ul
      className="flex shrink-0 items-center gap-8 pr-8"
      aria-hidden={copy || undefined}
    >
      <li className="text-fg-3 shrink-0 text-xs whitespace-nowrap">
        Per year{openedLabel ? ` · since ${openedLabel}` : ""}
      </li>
      {sorted.map((asset) => (
        <li key={asset.name} className="shrink-0">
          <Link
            href={assetHref(asset.name)}
            tabIndex={copy ? -1 : undefined}
            data-zone={asset.zone}
            className="text-fg-2 inline-flex min-h-10 items-center gap-1.5 rounded text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus)]"
          >
            <i
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[var(--zc)]"
            />
            <span className="text-fg font-medium">{asset.name}</span>
            <b className="font-mono font-medium text-[var(--zc)] tabular-nums">
              {formatPd(asset.pd)}
            </b>
            {asset.change !== undefined ? (
              <span className="font-mono tabular-nums">
                {formatPp(asset.change)}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className="rl-tick"
      role="region"
      aria-label="Yearly default risk of every asset"
    >
      <div
        className="rl-tick-track"
        style={
          {
            "--tick-dur": `${Math.max(30, sorted.length * 1.6)}s`,
          } as React.CSSProperties
        }
      >
        {list(false)}
        {list(true)}
      </div>
    </div>
  );
};

export default Ticker;
