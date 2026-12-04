"use client";

import React, { useEffect, useRef, useState } from "react";

import Link from "next/link";

import { type ZoneId, zoneLabel } from "@/hooks/useBoardData";

import { cn } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

/* Small InfoFi primitives shared by the Riskline pages. */

/** The kit's sliding-pill tabs, as a radio group. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
}: {
  value: T;
  options: { value: T; label: React.ReactNode; disabled?: boolean }[];
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="bg-surface-2 inline-flex max-w-full items-center gap-[3px] overflow-x-auto rounded-full p-[3px] [scrollbar-width:none]"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "shrink-0 cursor-pointer rounded-full px-3 whitespace-nowrap transition-[color,background-color,box-shadow] duration-200",
              size === "sm" ? "h-7 text-xs" : "h-[30px] text-[13px]",
              active
                ? "bg-surface text-fg shadow-elev"
                : "text-fg-2 hover:text-fg",
              option.disabled && "cursor-not-allowed opacity-50",
              FOCUS_RING,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export const ZonePill: React.FC<{ zone: ZoneId; className?: string }> = ({
  zone,
  className,
}) => (
  <span
    data-zone={zone}
    className={cn(
      "inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap",
      "bg-[var(--zs)] text-[var(--zc)]",
      className,
    )}
  >
    <i aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {zoneLabel(zone)}
  </span>
);

export const CategoryDot: React.FC<{
  category: string;
  className?: string;
}> = ({ category, className }) => (
  <i
    aria-hidden="true"
    data-cat={category}
    className={cn("size-2.5 shrink-0 rounded-full bg-[var(--cc)]", className)}
  />
);

export const SectionHead: React.FC<{
  id?: string;
  title: React.ReactNode;
  aside?: React.ReactNode;
  line?: React.ReactNode;
}> = ({ id, title, aside, line }) => (
  <div className="mb-3">
    <div className="flex flex-wrap items-baseline justify-between gap-4">
      <h2
        id={id}
        className="text-fg text-[1.4375rem] leading-tight font-medium max-md:text-[1.1875rem]"
      >
        {title}
      </h2>
      {aside}
    </div>
    {line ? (
      <p className="text-fg-2 mt-1 max-w-[70ch] text-sm leading-relaxed">
        {line}
      </p>
    ) : null}
  </div>
);

export const MoreLink: React.FC<{
  href: string;
  children: React.ReactNode;
  external?: boolean;
  className?: string;
}> = ({ href, children, external, className }) => {
  const cls = cn(
    "group text-link inline-flex min-h-11 items-center gap-1.5 rounded-row text-sm font-medium hover:underline hover:underline-offset-3",
    FOCUS_RING,
    className,
  );
  const arrow = (
    <span
      aria-hidden="true"
      className="inline-block transition-transform duration-150 group-hover:translate-x-[3px]"
    >
      {external ? "↗" : "→"}
    </span>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer noopener" className={cls}>
      {children} {arrow}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children} {arrow}
    </Link>
  );
};

/** "Prices read <time>": when the numbers on a section were last fetched. */
export const ReadAt: React.FC<{ at?: number; label?: string }> = ({
  at,
  label = "Prices read",
}) => {
  if (!at) return null;
  return (
    <span
      className="text-fg-2 inline-flex items-center gap-1.5 text-xs whitespace-nowrap"
      suppressHydrationWarning
    >
      <svg
        viewBox="0 0 24 24"
        className="size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {label}{" "}
      {new Date(at).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
      })}{" "}
      UTC
    </span>
  );
};

export const Panel: React.FC<{
  className?: string;
  children: React.ReactNode;
  as?: "div" | "section" | "figure";
}> = ({ className, children, as: Tag = "div" }) => (
  <Tag className={cn("bg-surface shadow-elev rounded-panel", className)}>
    {children}
  </Tag>
);

/** Width of an element, for SVG charts that draw at real pixel size. */
export const useElementWidth = <T extends HTMLElement>(fallback = 800) => {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(240, Math.round(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

export const formatPp = (pp: number) => {
  if (Math.abs(pp) < 0.005) return "0.00 pp";
  return `${pp > 0 ? "+" : "−"}${Math.abs(pp).toFixed(2)} pp`;
};

/** PD with two decimals, three under 0.1% so small values do not read as 0. */
export const formatPdShort = (pd: number) => {
  if (!(pd > 0)) return "0%";
  if (pd < 0.01) return "<0.01%";
  return `${pd.toFixed(pd < 0.1 ? 3 : 2)}%`;
};
