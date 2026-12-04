"use client";
import _Countdown, { type CountdownRenderProps } from "react-countdown";

import Cronometer from "@/assets/svg/cronometer.svg";

import { endTime } from "@/consts/markets";

/**
 * Time left to trade. `compact` is the one-word state under the quarter switch
 * ("trading ended" / "12d 4h left"); the full form carries its own label.
 */
const Countdown: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const renderer = ({
    days,
    hours,
    minutes,
    completed,
  }: CountdownRenderProps) => {
    const left =
      `${days > 0 ? `${days}d ` : ""}${hours > 0 ? `${hours}h ` : ""}${minutes > 0 ? `${minutes}m` : ""}`.trim();
    if (compact) {
      return (
        <span suppressHydrationWarning>
          {completed ? "trading ended" : `${left} left`}
        </span>
      );
    }
    return (
      <span className="text-fg text-sm font-medium" suppressHydrationWarning>
        {completed ? "Ended" : left}
      </span>
    );
  };

  const timer = (
    <_Countdown date={new Date(endTime * 1000)} {...{ renderer }} />
  );

  if (compact) return timer;

  return (
    <span className="inline-flex items-center gap-2">
      <Cronometer className="size-3.5 [&_path]:fill-current" />
      <span className="text-fg-2 text-sm">Countdown:</span>
      {timer}
    </span>
  );
};

export default Countdown;
