"use client";

import React from "react";

import { cn } from "@/utils";
import { getReadableTextColor } from "@/utils/getReadableTextColor";

import { FOCUS_RING } from "@/consts/styles";

/**
 * One chip per asset to show or hide it in a chart, with Clear all / Select
 * all, and hover reported up so a chart can highlight the line. Carried over
 * from the old Market Estimate legend.
 */
const AssetChips: React.FC<{
  symbols: string[];
  hidden: Set<string>;
  colorOf: Map<string, string>;
  onToggle: (symbol: string) => void;
  onToggleAll: () => void;
  onHover?: (symbol: string | null) => void;
}> = ({ symbols, hidden, colorOf, onToggle, onToggleAll, onHover }) => {
  const allHidden =
    symbols.length > 0 && symbols.every((symbol) => hidden.has(symbol));
  return (
    <div
      className="flex flex-wrap gap-1.5"
      onMouseLeave={() => onHover?.(null)}
    >
      {symbols.map((symbol) => {
        const active = !hidden.has(symbol);
        const color = colorOf.get(symbol) ?? "#8a8a96";
        return (
          <button
            key={symbol}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(symbol)}
            onMouseEnter={() => onHover?.(symbol)}
            onFocus={() => onHover?.(symbol)}
            className={cn(
              "h-7 cursor-pointer rounded-full border px-2.5 text-xs font-medium transition",
              FOCUS_RING,
              active
                ? "border-transparent"
                : "border-line bg-surface text-fg-2 hover:border-fg-2",
            )}
            style={
              active
                ? { backgroundColor: color, color: getReadableTextColor(color) }
                : undefined
            }
          >
            {symbol}
          </button>
        );
      })}
      <button
        type="button"
        onClick={onToggleAll}
        className={cn(
          "border-line bg-surface text-fg-2 hover:text-fg h-7 cursor-pointer rounded-full border px-2.5 text-xs font-medium",
          FOCUS_RING,
        )}
      >
        {allHidden ? "Select all" : "Clear all"}
      </button>
    </div>
  );
};

export default AssetChips;
