import { Tooltip } from "@kleros/ui-components-library";
import Link from "next/link";

import { useAssetColorMap } from "@/hooks/useAssetColorMap";
import { useRawMarketData } from "@/hooks/useMarketData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";

import HelpIcon from "@/assets/menu-icons/help.svg";

import { cn, formatPd } from "@/utils";
import { getReadableTextColor } from "@/utils/getReadableTextColor";

import { endTime } from "@/consts/markets";
import { FOCUS_RING } from "@/consts/styles";

import { DefaultDefinition } from "../board/definition";

import Countdown from "./Countdown";

export const tradingEnds = () =>
  new Date(endTime * 1000).toLocaleString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " UTC";

/** The question as the market asks it, with the definition on "Default (PD)". */
export const MarketQuestion: React.FC<{ className?: string }> = ({
  className,
}) => (
  // Not a <p>: the Tooltip renders a <div> wrapper, and a div inside a p is a
  // parse error that fails hydration.
  <div className={cn("text-fg-2 text-base leading-relaxed", className)}>
    What is the yearly Probability of{" "}
    <Tooltip
      text={(<DefaultDefinition />) as unknown as string}
      place="bottom"
      wrapperProps={{ className: "inline-flex items-center" }}
      className="max-w-94 [&>small]:text-sm"
    >
      <span className="text-fg cursor-help border-b border-dotted border-current">
        Default (PD)
      </span>
      <HelpIcon className="ml-1 inline-block size-3.5" />
    </Tooltip>{" "}
    for the following DeFi assets during Q3 2026?
  </div>
);

/** Q3 2026 is the only market; Q4 is announced but not open. */
export const QuarterSwitch: React.FC<{ current?: boolean }> = ({
  current = true,
}) => (
  <nav
    aria-label="Quarter"
    className="bg-surface-2 rounded-card inline-flex shrink-0 gap-0.5 p-0.5 shadow-[inset_0_0_0_1px_var(--input-border)]"
  >
    <Link
      href="/quarters"
      aria-current={current ? "page" : undefined}
      className={cn(
        "grid min-h-11 content-center rounded-[6px] px-3 leading-tight",
        current ? "bg-surface shadow-elev" : "hover:bg-surface-3",
        FOCUS_RING,
      )}
    >
      <b className="text-fg text-sm font-medium">Q3 2026</b>
      <span className="text-fg-2 text-xs">
        <Countdown compact />
      </span>
    </Link>
    <span
      aria-disabled="true"
      className="grid min-h-11 cursor-not-allowed content-center rounded-[6px] px-3 leading-tight opacity-70"
    >
      <b className="text-fg text-sm font-medium">Q4 2026</b>
      <span className="text-fg-2 text-xs">coming soon</span>
    </span>
  </nav>
);

/** Shown once the market resolves: what each winning outcome paid. */
export const ResolvedBanner: React.FC = () => {
  const { data } = useRawMarketData();
  const colorOf = useAssetColorMap();
  const {
    isResolved,
    payoutFractions,
    isLoading: isLoadingResolution,
  } = useRiskMarketResolution();

  const winningOutcomes =
    isResolved && payoutFractions
      ? (data?.marketData?.outcomes ?? [])
          .map((outcome, index) => ({
            outcome,
            index,
            payoutFraction: payoutFractions[index] ?? 0,
          }))
          .filter(({ payoutFraction }) => payoutFraction > 0)
      : [];

  if (isLoadingResolution || winningOutcomes.length === 0) return null;

  return (
    <div className="bg-surface shadow-elev rounded-panel w-full space-y-2 p-4">
      <h2 className="text-fg text-base font-medium">Market resolved:</h2>
      <div className="flex flex-row flex-wrap items-center gap-2">
        {winningOutcomes.map(({ outcome, index, payoutFraction }) => {
          const color = colorOf(outcome);
          return (
            <div
              className="flex h-fit flex-row gap-2 rounded-full px-2 py-0.5"
              key={index}
              style={{ backgroundColor: color }}
            >
              <p
                className="text-xs"
                style={{ color: getReadableTextColor(color) }}
              >
                {outcome}
                <span className="mx-1 text-xs">|</span>
                {formatPd(payoutFraction * 100)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Board hero: the question, the quarter, and when trading ends. */
const Header: React.FC<{ assetCount?: number }> = ({ assetCount }) => (
  <section aria-labelledby="rl-h1" className="flex flex-col gap-4">
    <div className="flex items-start justify-between gap-6 max-md:flex-col max-md:gap-4">
      <div>
        <h1
          id="rl-h1"
          className="text-fg max-w-[22ch] text-[2.5rem] leading-tight font-medium tracking-[-0.02em] max-md:text-[2.0625rem]"
        >
          How likely is each asset to default this year?
        </h1>
        <p className="text-fg-2 mt-3 max-w-[62ch] text-base">
          {assetCount ?? "Every"} DeFi assets, one Seer market on Gnosis, placed
          by Credora rating.
        </p>
      </div>
      <QuarterSwitch />
    </div>
    <MarketQuestion />
    <p className="text-fg-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span>
        Trading period: until{" "}
        <span className="text-fg font-medium">{tradingEnds()}</span>
      </span>
      <Countdown />
    </p>
    <ResolvedBanner />
  </section>
);

export default Header;
