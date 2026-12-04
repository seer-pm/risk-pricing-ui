"use client";

import React, { useMemo, useState } from "react";

import { useRouter } from "next/navigation";

import {
  assetHref,
  type BoardAsset,
  RATING_ORDER,
  ratingRank,
  ZONES,
  zoneLabel,
} from "@/hooks/useBoardData";

import { useElementWidth } from "@/components/infofi";

import { formatPd } from "@/utils";

import { ASSET_CATEGORIES } from "../RiskPricing/constants";

export type GroupBy = "rating" | "category";

const NOT_RATED = "Not rated";

/** Log axis ticks, in percent a year. */
const TICKS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

const M = { top: 16, right: 132, bottom: 56, left: 64 };

/**
 * Every asset as a dot: across, its Credora rating (or its category); up, the
 * market's yearly PD on a log axis, over the four risk zones. Dots outside the
 * current filters fade rather than vanish, so the shape of the market stays
 * readable while one slice is picked out. A dot is a link to the asset.
 */
const RatingScatter: React.FC<{
  assets: BoardAsset[];
  matches: (asset: BoardAsset) => boolean;
  groupBy: GroupBy;
}> = ({ assets, matches, groupBy }) => {
  const router = useRouter();
  const [ref, width] = useElementWidth<HTMLDivElement>(1100);
  const [hover, setHover] = useState<string | null>(null);

  const isPhone = width < 560;
  const height = isPhone ? 440 : 520;
  const m = isPhone ? { ...M, right: 12, left: 48 } : M;
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;

  const columns = useMemo(() => {
    if (groupBy === "category") {
      return ASSET_CATEGORIES.map(({ id, label }) => ({
        key: id,
        label: label.replace(" Based", ""),
        members: assets.filter((a) => a.category === id),
      })).filter((c) => c.members.length > 0);
    }
    const keys = [
      ...RATING_ORDER.filter((r) => assets.some((a) => a.rating === r)),
      ...(assets.some((a) => ratingRank(a.rating) < 0) ? [NOT_RATED] : []),
    ];
    return keys.map((key) => ({
      key,
      label: key,
      members: assets.filter((a) =>
        key === NOT_RATED ? ratingRank(a.rating) < 0 : a.rating === key,
      ),
    }));
  }, [assets, groupBy]);

  const maxPd = Math.max(20, ...assets.map((a) => a.pd));
  const minPd = Math.min(
    0.05,
    ...assets.filter((a) => a.pd > 0).map((a) => a.pd),
  );
  const lo = Math.log10(TICKS.filter((t) => t <= minPd).at(-1) ?? 0.01);
  const hi = Math.log10(TICKS.find((t) => t >= maxPd) ?? 100);
  const y = (pd: number) =>
    m.top +
    plotH -
    ((Math.log10(Math.max(pd, 10 ** lo)) - lo) / (hi - lo)) * plotH;

  const colW = plotW / Math.max(1, columns.length);

  const points = columns.flatMap((column, c) => {
    const cx = m.left + colW * (c + 0.5);
    const sorted = [...column.members].sort((a, b) => b.pd - a.pd);
    // Spread dots that would overlap: neighbours in PD alternate left/right.
    return sorted.map((asset, i) => {
      const crowd = sorted.filter(
        (other) => Math.abs(y(other.pd) - y(asset.pd)) < 12,
      );
      const slot = crowd.indexOf(asset);
      const spread = Math.min(colW / 2 - 10, 11);
      const dx =
        crowd.length > 1
          ? (slot - (crowd.length - 1) / 2) *
            Math.min(spread, colW / (crowd.length + 1))
          : 0;
      return { asset, x: cx + dx, y: y(asset.pd), i };
    });
  });

  // Label the three riskiest and the safest shown, plus the hovered one.
  const visible = points.filter((p) => matches(p.asset));
  const byPd = [...visible].sort((a, b) => b.asset.pd - a.asset.pd);
  const labelled = new Set(
    [...byPd.slice(0, 3), ...byPd.slice(-1)].map((p) => p.asset.name),
  );
  if (hover) labelled.add(hover);

  const hovered = points.find((p) => p.asset.name === hover);

  return (
    <div ref={ref} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="group"
        aria-label={`Assets by ${groupBy === "rating" ? "Credora rating" : "category"} and yearly default risk. Each dot opens its asset.`}
        className="block overflow-visible font-sans text-xs tabular-nums"
      >
        {/* Zone bands */}
        {ZONES.map((zone) => {
          const top = y(Math.min(zone.to, 10 ** hi));
          const bottom = y(Math.max(zone.from, 10 ** lo));
          if (bottom <= top) return null;
          return (
            <g key={zone.id} data-zone={zone.id}>
              <rect
                className="rl-band"
                x={m.left}
                y={top}
                width={plotW}
                height={bottom - top}
              />
              {!isPhone ? (
                <text
                  x={width - m.right + 8}
                  y={top + 14}
                  className="fill-[var(--text-2)]"
                  fontSize={11}
                >
                  {zone.label}{" "}
                  {zone.id === "critical" ? "10%+" : `${zone.from}–${zone.to}%`}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Y grid + ticks */}
        {TICKS.filter((t) => Math.log10(t) >= lo && Math.log10(t) <= hi).map(
          (t) => (
            <g key={t}>
              <line
                x1={m.left}
                x2={m.left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--border)"
                strokeOpacity={0.6}
              />
              <text
                x={m.left - 8}
                y={y(t) + 4}
                textAnchor="end"
                className="fill-[var(--text-2)]"
              >
                {t < 1 ? `${t}%` : `${t}%`}
              </text>
            </g>
          ),
        )}
        {!isPhone ? (
          <text
            transform={`translate(14 ${m.top + plotH / 2}) rotate(-90)`}
            textAnchor="middle"
            className="fill-[var(--text-2)]"
          >
            Yearly chance of default, market price (log scale)
          </text>
        ) : null}

        {/* Columns */}
        {columns.map((column, c) => {
          const cx = m.left + colW * (c + 0.5);
          return (
            <g key={column.key}>
              <line
                x1={cx}
                x2={cx}
                y1={m.top}
                y2={m.top + plotH}
                stroke="var(--border)"
                strokeDasharray="2 4"
              />
              <text
                x={cx}
                y={m.top + plotH + 20}
                textAnchor="middle"
                className="fill-[var(--text)] font-medium"
              >
                {column.label}
              </text>
              <text
                x={cx}
                y={m.top + plotH + 36}
                textAnchor="middle"
                fontSize={11}
                className="fill-[var(--text-2)]"
              >
                {column.members.length}
              </text>
            </g>
          );
        })}
        {!isPhone ? (
          <text
            x={m.left + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            className="fill-[var(--text-2)]"
          >
            {groupBy === "rating"
              ? "Credora rating (best → worst) · number of assets under each"
              : "Asset category · number of assets under each"}
          </text>
        ) : null}

        {/* Dots */}
        {points.map(({ asset, x, y: py, i }) => {
          const on = matches(asset);
          return (
            <a
              key={asset.name}
              href={assetHref(asset.name)}
              className="rl-pt"
              data-cat={asset.category}
              aria-label={`${asset.name}, ${asset.categoryLabel}, ${formatPd(asset.pd)} a year, ${zoneLabel(asset.zone)}, Credora ${asset.rating ?? "not rated"}`}
              tabIndex={on ? 0 : -1}
              style={{ opacity: on ? 1 : 0.2 }}
              onClick={(event) => {
                event.preventDefault();
                router.push(assetHref(asset.name));
              }}
              onMouseEnter={() => setHover(asset.name)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(asset.name)}
              onBlur={() => setHover(null)}
            >
              <circle cx={x} cy={py} r={14} fill="transparent" />
              <circle
                className="rl-ring"
                cx={x}
                cy={py}
                r={9}
                fill="none"
                stroke="var(--violet)"
                strokeWidth={2}
                opacity={0}
              />
              <circle
                className="rl-dot"
                cx={x}
                cy={py}
                r={6}
                style={{ animationDelay: `${i * 12}ms` }}
              />
            </a>
          );
        })}
        {points
          .filter((p) => labelled.has(p.asset.name) && matches(p.asset))
          .map(({ asset, x, y: py }) => (
            <text
              key={`l-${asset.name}`}
              className="rl-label"
              x={x + 10}
              y={py + 4}
            >
              {asset.name}
            </text>
          ))}
      </svg>

      {hovered ? (
        <div
          role="tooltip"
          className="shadow-overlay rounded-card text-fg-2 pointer-events-none absolute z-10 w-max max-w-[260px] bg-[var(--overlay-bg)] p-3 text-[13px]"
          style={{
            left: Math.min(hovered.x + 14, width - 220),
            top: Math.max(0, hovered.y - 70),
          }}
        >
          <p className="flex items-baseline gap-2">
            <b className="text-fg text-base font-medium">
              {hovered.asset.name}
            </b>
            {hovered.asset.categoryLabel}
          </p>
          <p
            className="my-0.5 flex items-center gap-2"
            data-zone={hovered.asset.zone}
          >
            <b className="text-fg font-mono text-base font-medium">
              {formatPd(hovered.asset.pd)}
            </b>
            <span className="text-[var(--zc)]">
              {zoneLabel(hovered.asset.zone)}
            </span>
          </p>
          <p>Credora {hovered.asset.rating ?? "not rated"}</p>
          <p className="text-link mt-1.5">Open the asset →</p>
        </div>
      ) : null}
    </div>
  );
};

export default RatingScatter;
