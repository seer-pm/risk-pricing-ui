"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Slider } from "@kleros/ui-components-library";
import clsx from "clsx";

import { RiskPricingOutcome } from "@/hooks/useMarketData";

import { Skeleton } from "@/components/Skeleton";
import WithHelpTooltip from "@/components/WithHelpTooltip";

import { formatPd, SLIDER_PD_DECIMALS } from "@/utils";

import {
  logScalePercent,
  logScaleToValue,
  MARKET_PD_TOOLTIP,
  MAX_RISK,
  zones,
} from "./constants";
import RiskZoneBar from "./RiskZoneBar";
import { usePredictionDrag } from "./usePredictionDrag";

const LoadingSkeleton: React.FC = () => (
  <div className="relative w-full">
    <Skeleton className="h-2 w-full rounded-[30px]" />
    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/3">
      <Skeleton className="h-[22px] w-[42px]" />
      <Skeleton
        className="mx-auto h-9 w-0.75 rounded-b-full"
        variant="secondary"
      />
    </div>
  </div>
);
const maxValue = MAX_RISK;

// Top of the market row: the pill sits under the thumb (24px tall, centred on
// the 28px track row), and the stem runs from just above the track down to it.
const MARKET_ROW_TOP = "36px";

/**
 * Track and label widths, for labels that stay on the track: a label centres
 * on its value and only slides inwards as far as its own width needs to fit
 * between the two ends. Until the first measure it simply centres.
 */
const useTrackWidths = (ready: boolean) => {
  const track = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  const market = useRef<HTMLDivElement>(null);
  const [w, setW] = useState({ track: 0, value: 0, market: 0 });
  useEffect(() => {
    if (!ready) return;
    const measure = () =>
      setW({
        track: track.current?.offsetWidth ?? 0,
        value: value.current?.offsetWidth ?? 0,
        market: market.current?.offsetWidth ?? 0,
      });
    measure();
    const ro = new ResizeObserver(measure);
    [track, value, market].forEach((r) => r.current && ro.observe(r.current));
    return () => ro.disconnect();
  }, [ready]);
  const left = (percent: number, width: number) => {
    if (!w.track || !width) return `${percent}%`;
    const half = Math.min(width, w.track) / 2;
    const x = (percent / 100) * w.track;
    return `${Math.min(Math.max(x, half), w.track - half)}px`;
  };
  return { track, value, market, w, left };
};

// ---------------------------------------------------------------------------
// Component
//
// Assets only. "No To All" is no longer a card in the list - it is the sticky
// NoToAllStrip above it, which drives the same drag hook from the other end.
// ---------------------------------------------------------------------------

const PredictionSlider = ({ outcome }: { outcome: RiskPricingOutcome }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // PD spans orders of magnitude across assets, so the track is log-scaled:
  // logScalePercent maps a PD to a track position, logScaleToValue maps back.
  const { displayValue, hasUserPrediction, handleChange, handleChangeEnd } =
    usePredictionDrag({ outcome, isNoToAll: false });

  const onChange = useCallback(
    (scaled: number) => handleChange(logScaleToValue(scaled)),
    [handleChange],
  );

  const onChangeEnd = useCallback(
    (scaled: number | number[]) =>
      handleChangeEnd(
        logScaleToValue(Array.isArray(scaled) ? scaled[0] : scaled),
      ),
    [handleChangeEnd],
  );

  const formatted = useCallback(
    (scaled: number) => formatPd(logScaleToValue(scaled), SLIDER_PD_DECIMALS),
    [],
  );

  // Market-probability derived values (do not change during dragging).
  const marketPercent = outcome.probability * 100;

  const zone = useMemo(
    () =>
      zones.find((z) => marketPercent >= z.from && marketPercent <= z.to) ??
      zones[0],
    [marketPercent],
  );

  const theme = useMemo(
    // The winner's tokens, so the slider follows light and dark
    () => ({
      sliderColor: "var(--risk-low-soft)",
      thumbColor: "var(--risk-low)",
    }),
    [],
  );

  const marketPos = logScalePercent(marketPercent);
  const valuePos = logScalePercent(displayValue);
  const { track, value, market, w, left } = useTrackWidths(mounted);

  // At rest the thumb sits on the market value, which the market pill already
  // reads out, so the estimate above the thumb shows once it says something new.
  const showValue =
    hasUserPrediction || Math.abs(displayValue - marketPercent) > 1e-9;

  if (!mounted) return <LoadingSkeleton />;

  return (
    // The inset lives on this OUTER wrapper, never on the relative container
    // below: `left: %` on the stem resolves against the padding box, so
    // padding the positioning context itself would shift it off its value.
    <div className="w-full px-4 md:px-10">
      {/* Positioning context: the track box. Three rows that never share
          space, so nothing covers anything at any value:
          - the estimate, above the thumb;
          - the track, with the market stem crossing it at the market value;
          - the market pill and its "Market PD (Ann.)" caption, under the thumb.
          Both labels centre on their value and stop at the ends of the track;
          the stem keeps marking the exact market value. */}
      <div className="relative w-full" ref={track}>
        <Slider
          className={clsx(
            "w-full",
            // The Slider's own value label is centred on the thumb and runs off
            // the track at either end; the clamped one below replaces it.
            "[&_#slider-label]:invisible",
            // The thumb (the label's parent) paints over the market stem
            "[&_div:has(>#slider-label)]:z-[1]",

            // Thumb — reads against the track in both themes.
            "[&_[role=slider]]:border-4",
            "[&_[role=slider]]:border-klerosUIComponentsWhiteBackground",
            "[&_[role=slider]]:bg-klerosUIComponentsWhiteBackground",
            "[&_[role=slider]]:shadow-md",
          )}
          step={0.0001}
          maxValue={maxValue}
          minValue={0}
          value={valuePos}
          leftLabel=""
          rightLabel=""
          aria-label={`${outcome.outcome} probability of default`}
          callback={onChange}
          onChangeEnd={onChangeEnd}
          formatter={formatted}
          // @ts-expect-error other values not needed
          theme={theme}
        />

        {/* The estimate, above the thumb (the Slider's own label, kept on the track) */}
        <span
          ref={value}
          aria-hidden="true"
          className={clsx(
            "text-klerosUIComponentsPrimaryText pointer-events-none absolute -top-6 -translate-x-1/2",
            "text-sm leading-5 font-semibold whitespace-nowrap",
            !showValue && "invisible",
          )}
          style={{ left: left(valuePos, w.value) }}
        >
          {formatPd(displayValue, SLIDER_PD_DECIMALS)}
        </span>

        {/* The market stem: from just above the track down to the pill.
            Rendered after the Slider so it paints over the track; the thumb
            (z-[1] above) covers it while it rests on the market value. */}
        <span
          aria-hidden="true"
          className={clsx(
            "bg-klerosUIComponentsPrimaryText pointer-events-none absolute top-1",
            "w-0.75 -translate-x-1/2 rounded-full",
          )}
          style={{
            left: `${marketPos}%`,
            height: `calc(${MARKET_ROW_TOP} - 0.25rem)`,
          }}
        />

        {/* The market pill and caption (they do not move while dragging) */}
        <div
          ref={market}
          className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center"
          style={{ top: MARKET_ROW_TOP, left: left(marketPos, w.market) }}
        >
          <div
            className="rounded-base px-2 py-0.75 text-center text-xs"
            // The market's zone in the winner's zone-chip colours (they follow light and dark)
            style={{
              backgroundColor: `var(--risk-${zone.label.toLowerCase()}-soft)`,
              color: `var(--risk-${zone.label.toLowerCase()})`,
            }}
          >
            {formatPd(marketPercent, SLIDER_PD_DECIMALS)}
          </div>
          {/* pointer-events-auto: the marker wrapper disables pointer events so
            it never blocks the slider, but the tooltip still needs hover. */}
          <div className="pointer-events-auto flex items-center justify-center whitespace-nowrap">
            <label className="text-klerosUIComponentsPrimaryText text-xs">
              Market PD (Ann.)
            </label>
            <WithHelpTooltip tooltipMsg={MARKET_PD_TOOLTIP} place="top" />
          </div>
        </div>
      </div>

      {/* mt-14: room for the market pill and caption under the track (they end
          ~38px below the track box); the legend's icon pills poke 10px above
          its line. */}
      <RiskZoneBar size="sm" className="mt-14" />
    </div>
  );
};

export default React.memo(PredictionSlider);
