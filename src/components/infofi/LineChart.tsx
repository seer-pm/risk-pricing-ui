"use client";

import React, { useMemo, useState } from "react";

import { ZONES } from "@/hooks/useBoardData";

import { useElementWidth } from ".";

export type LinePoint = { t: number; v: number };
export type LineSeries = {
  key: string;
  label: string;
  color: string;
  points: LinePoint[];
};

const fmtDate = (t: number) =>
  new Date(t * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/**
 * A plain step chart in the InfoFi chartkit style: value against time, a
 * hover crosshair with the reading, the last value printed at the right end,
 * and optional risk-zone bands behind. Values are percentages.
 */
const LineChart: React.FC<{
  series: LineSeries[];
  height?: number;
  zones?: boolean;
  /** Mark each point where the value changes (one series only). */
  markChanges?: boolean;
  format?: (v: number) => string;
  ariaLabel: string;
  minSpan?: number;
}> = ({
  series,
  height = 260,
  zones = false,
  markChanges = false,
  format = (v) => `${v.toFixed(2)}%`,
  ariaLabel,
  minSpan = 2,
}) => {
  const [ref, width] = useElementWidth<HTMLDivElement>(900);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const m = { top: 16, right: 76, bottom: 28, left: 52 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;

  const all = series.flatMap((s) => s.points);
  const t0 = Math.min(...all.map((p) => p.t));
  const t1 = Math.max(...all.map((p) => p.t));
  const { lo, hi } = useMemo(() => {
    const vs = all.map((p) => p.v);
    let min = Math.min(...vs);
    let max = Math.max(...vs);
    if (zones) {
      min = 0;
      max = Math.max(max * 1.15, minSpan);
    } else {
      const pad = Math.max((max - min) * 0.25, minSpan / 2);
      min = Math.max(0, min - pad);
      max = max + pad;
    }
    return { lo: min, hi: max };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, zones, minSpan]);

  if (!all.length) return null;

  const x = (t: number) =>
    m.left + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => m.top + plotH - ((v - lo) / (hi - lo || 1)) * plotH;

  const step = (points: LinePoint[]) =>
    points
      .map((p, i) =>
        i === 0 ? `M${x(p.t)},${y(p.v)}` : `H${x(p.t)}V${y(p.v)}`,
      )
      .join("");

  // Nice y ticks
  const span = hi - lo;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => raw <= k)!;
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / unit) * unit; v <= hi + 1e-9; v += unit)
    ticks.push(v);

  const xTicks = [t0, t0 + (t1 - t0) / 2, t1];

  const hoverT =
    hoverX !== null ? t0 + ((hoverX - m.left) / plotW) * (t1 - t0) : null;
  const readAt = (points: LinePoint[], t: number) => {
    let found = points[0];
    for (const p of points) {
      if (p.t <= t) found = p;
      else break;
    }
    return found;
  };

  return (
    <div ref={ref} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={ariaLabel}
        className="block overflow-visible font-sans text-xs tabular-nums"
        onMouseMove={(e) => {
          const box = (
            e.currentTarget as SVGSVGElement
          ).getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * width;
          setHoverX(px >= m.left && px <= m.left + plotW ? px : null);
        }}
        onMouseLeave={() => setHoverX(null)}
      >
        {zones
          ? ZONES.map((zone) => {
              const top = y(Math.min(zone.to, hi));
              const bottom = y(Math.max(zone.from, lo));
              if (bottom <= top) return null;
              return (
                <g key={zone.id} data-zone={zone.id}>
                  <rect
                    x={m.left}
                    y={top}
                    width={plotW}
                    height={bottom - top}
                    fill="var(--zs)"
                    opacity={0.55}
                  />
                  {bottom - top > 16 ? (
                    <text
                      x={m.left + plotW - 4}
                      y={top + 13}
                      textAnchor="end"
                      fontSize={11}
                      className="fill-[var(--text-2)]"
                    >
                      {zone.id === "critical"
                        ? "Critical 10%+"
                        : `${zone.label} below ${zone.to}%`}
                    </text>
                  ) : null}
                </g>
              );
            })
          : null}
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={m.left}
              x2={m.left + plotW}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--chart-grid)"
            />
            <text
              x={m.left - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-[var(--chart-axis)]"
            >
              {format(v)}
            </text>
          </g>
        ))}
        <line
          x1={m.left}
          x2={m.left + plotW}
          y1={m.top + plotH}
          y2={m.top + plotH}
          stroke="var(--chart-axis)"
          strokeOpacity={0.5}
        />
        {xTicks.map((t, i) => (
          <text
            key={i}
            x={x(t)}
            y={height - 6}
            textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
            className="fill-[var(--chart-axis)]"
          >
            {fmtDate(t)}
          </text>
        ))}

        {series.map((s) => (
          <g key={s.key}>
            <path
              d={step(s.points)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {markChanges
              ? s.points
                  .filter((p, i, arr) => i === 0 || p.v !== arr[i - 1].v)
                  .map((p, i) => (
                    <circle
                      key={i}
                      cx={x(p.t)}
                      cy={y(p.v)}
                      r={3}
                      fill={i === 0 ? "var(--bg)" : s.color}
                      stroke={s.color}
                      strokeWidth={1.5}
                    />
                  ))
              : null}
            {s.points.length ? (
              <text
                x={m.left + plotW + 8}
                y={y(s.points[s.points.length - 1].v) + 4}
                className="fill-[var(--text)] font-mono"
                fontSize={12}
              >
                {format(s.points[s.points.length - 1].v)}
              </text>
            ) : null}
          </g>
        ))}

        {hoverX !== null && hoverT !== null ? (
          <line
            x1={hoverX}
            x2={hoverX}
            y1={m.top}
            y2={m.top + plotH}
            stroke="var(--text-3)"
            strokeDasharray="3 3"
          />
        ) : null}
      </svg>
      {hoverX !== null && hoverT !== null ? (
        <div
          className="shadow-overlay rounded-card text-fg-2 pointer-events-none absolute top-2 z-10 grid w-max gap-0.5 bg-[var(--overlay-bg)] p-2 text-xs"
          style={{ left: Math.min(hoverX + 10, width - 170) }}
        >
          <span>{fmtDate(hoverT)}</span>
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <i
                className="h-[3px] w-3 rounded-full"
                style={{ background: s.color }}
              />
              {s.label}
              <b className="text-fg ml-auto pl-3 font-mono font-medium">
                {format(readAt(s.points, hoverT).v)}
              </b>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default LineChart;
