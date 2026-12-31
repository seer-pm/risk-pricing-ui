"use client";

import { useEffect, useId, useState } from "react";

import { EfIcon } from "@seer-pm/ui-kit";
import Link from "next/link";

import { useBoardSnapshot } from "@/hooks/useBoardSnapshot";

import { Spin, StateBox, useAfter } from "@/components/StateBox";

import { formatPd } from "@/utils";
import { payoutShares } from "@/utils/payoutShares";

import { endTime, getRiskPricingMarket } from "@/consts/markets";

import { DEFAULT_DEFINITION } from "./model";

const quarterLabel = (q: string) => {
  const m = /^(\d{4})-Q(\d)$/.exec(q);
  return m ? `Q${m[2]} ${m[1]}` : q;
};
const next = (q: string) => {
  const m = /^(\d{4})-Q(\d)$/.exec(q);
  if (!m) return q;
  return +m[2] === 4 ? `${+m[1] + 1}-Q1` : `${m[1]}-Q${+m[2] + 1}`;
};

/** "3d 4h", "4h 12m", "12m": ui.js fmt.countdown, which the quarter switch uses; "under 1m" at the end */
const countdown = (ms: number) => {
  if (ms < 60_000) return "under 1m";
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m % 60}m`;
};

/**
 * The time now, read again on mount and then every minute until `until` (the app's live Countdown). The first
 * paint is the page file's, drawn when the site was built, and hydration leaves its text as it is: `live` turns
 * true on mount, and as a `key` on what shows the time it makes React draw that again.
 */
const useMinuteClock = (until: number) => {
  const [now, setNow] = useState(() => Date.now());
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= until && id) clearInterval(id);
    };
    tick();
    if (Date.now() < until) id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [until]);
  return { now, key: live ? "live" : "built" };
};

/**
 * The winner's quarter switch (risk.js quarterSwitch) as one quiet line, for Predict: the estimates there
 * always go to the current market, so the quarter is context rather than a choice. Same two links as the
 * switch: the quarter's page, and the next quarter's "not open yet" page. The close carries its time of day
 * and, while trading is open, a countdown that moves every minute.
 */
export const QuarterLine: React.FC = () => {
  const q = getRiskPricingMarket()!.quarter;
  const n = next(q);
  const endMs = endTime * 1000;
  const end = new Date(endMs);
  const month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const hhmm = end.toISOString().slice(11, 16);
  const day = `${end.getUTCDate()} ${month[end.getUTCMonth()]}, ${hhmm} UTC`;
  const { now, key } = useMinuteClock(endMs);
  const ended = endMs <= now;
  return (
    <nav className="rl-qline" aria-label="Quarter">
      <Link href={`/quarters?q=${q}`} className="rl-qline-cur">
        <i
          key={`dot-${key}`}
          aria-hidden="true"
          data-ended={String(ended)}
          suppressHydrationWarning
        />
        {quarterLabel(q)} market
        <span key={key} suppressHydrationWarning>
          {ended
            ? `trading ended ${day}`
            : `trading ends ${day} · ${countdown(endMs - now)} left`}
        </span>
      </Link>
      <Link href={`/quarters?q=${n}`} className="rl-qline-next">
        {quarterLabel(n)}: coming soon →
      </Link>
    </nav>
  );
};

/** The winner's "What counts as default" accordion (.ef-acc.t-acc.rp-acc), React-driven. */
export const DefaultAccordion: React.FC = () => {
  const [open, setOpen] = useState(false);
  const id = useId();
  const def = DEFAULT_DEFINITION(quarterLabel(getRiskPricingMarket()!.quarter));
  return (
    <div className="ef-acc t-acc rp-acc" data-open={String(open)}>
      <button
        type="button"
        className="ef-acc-head t-acc-head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span>What counts as default</span>
        <EfIcon name="chevron-down" className="t-acc-chevron" />
      </button>
      <div
        className="t-acc-panel"
        id={id}
        // React 18 does not know `inert`; an empty string sets the attribute
        {...(open ? {} : ({ inert: "" } as Record<string, string>))}
      >
        <div className="t-acc-panel-inner rp-acc-body">
          <p>{def.intro}</p>
          <ul>
            {def.rules.map((r) => (
              <li key={r.name}>
                <b>{r.name}</b>: {r.text}
              </li>
            ))}
          </ul>
          <p>{def.window}</p>
        </div>
      </div>
    </div>
  );
};

export type SkeletonPage =
  | "board"
  | "asset"
  | "quarter"
  | "history"
  | "predict";

const Bar: React.FC<{ w: string; h?: string; className?: string }> = ({
  w,
  h,
  className,
}) => (
  <span
    className={`ef-skel-bar${className ? ` ${className}` : ""}`}
    style={{ width: w, ...(h ? { height: h } : {}) }}
  />
);

const SkelHead: React.FC<{
  lines?: number;
  aside?: boolean;
  top?: boolean;
}> = ({ lines = 1, aside = true, top = false }) => (
  <div className={`rl-skel-head${top ? "is-top" : ""}`}>
    <div className="rl-skel-stack">
      <Bar w="min(420px, 80%)" className="rl-skel-h1" />
      {lines > 1 ? <Bar w="min(300px, 60%)" className="rl-skel-h1" /> : null}
      <Bar w="min(360px, 70%)" className="rl-skel-sub" />
    </div>
    {aside ? <span className="rl-skel-qs" /> : null}
  </div>
);

/** A card in the winner's figure frame (.dv): its title and caption bars, the rest left quiet */
export const SkelPanel: React.FC<{ h: number; className?: string }> = ({
  h,
  className,
}) => (
  <div
    className={`rl-skel-panel${className ? ` ${className}` : ""}`}
    style={{ minHeight: h }}
  >
    <Bar w="min(220px, 60%)" className="ef-skel-bar--lg" />
    <Bar w="min(140px, 40%)" />
  </div>
);

const SkelRows: React.FC<{ n: number }> = ({ n }) => (
  <div className="rl-skel-rows">
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className="ef-skel-row" />
    ))}
  </div>
);

const SLOW_READ_MS = 8000;

/** Heard at once, seen when it takes long: until then the page's own shape says enough */
const SlowRead: React.FC<{ onRetry: () => unknown }> = ({ onRetry }) => {
  const [round, setRound] = useState(0);
  return useAfter(SLOW_READ_MS, round) ? (
    <StateBox
      kind="working"
      title="Still reading the market prices"
      actions={
        <button
          type="button"
          className="ef-btn ef-btn--secondary ef-btn--sm"
          onClick={() => {
            setRound((n) => n + 1);
            onRetry();
          }}
        >
          Try again
        </button>
      }
    >
      This takes longer than usual. The page shows them as soon as they are
      here.
    </StateBox>
  ) : (
    <p className="ef-sr-only" role="status">
      Loading market data…
    </p>
  );
};

/** In place of the page when there is nothing true to draw */
export const ReadFailed: React.FC<{
  onRetry: () => unknown;
  isRetrying: boolean;
}> = ({ onRetry, isRetrying }) => (
  <section className="ef-empty rp-empty" role="alert">
    <p className="ef-empty-title">Couldn’t load market data.</p>
    <p>
      The market feed is unreachable right now. Your predictions are saved in
      this browser and nothing has been lost.
    </p>
    <p className="rp-empty-go">
      <button
        type="button"
        className="ef-btn ef-btn--secondary"
        disabled={isRetrying}
        aria-busy={isRetrying || undefined}
        onClick={() => onRetry()}
      >
        {isRetrying ? <Spin className="rl-btn-spin" /> : null}
        Try again
      </button>
    </p>
  </section>
);

/**
 * Loading state for the risk pages: the page's own shape in the winner's skeleton bars (core.css
 * .ef-skel-bar / .ef-skel-row, --skeleton), pulsing until the market, its solve, Credora and the history
 * have all arrived.
 */
export const RiskSkeleton: React.FC<{
  page: SkeletonPage;
  /** Reloads the page when left out: before the page's own code is here there is nothing else to ask again */
  onRetry?: () => unknown;
}> = ({ page, onRetry = () => window.location.reload() }) => (
  <div className="rl-skel">
    <SlowRead onRetry={onRetry} />
    {page === "asset" ? (
      <>
        <Bar w="160px" />
        <SkelHead aside={false} />
        <div className="rl-skel-acols">
          <div className="rl-skel-stack">
            <SkelPanel h={220} />
            <SkelPanel h={300} />
          </div>
          <SkelPanel h={420} className="rl-skel-side" />
        </div>
      </>
    ) : page === "predict" ? (
      <>
        <span className="ef-skel-row" />
        <SkelPanel h={120} />
        <SkelRows n={6} />
      </>
    ) : (
      <>
        <SkelHead
          lines={page === "board" ? 2 : 1}
          aside={page !== "history"}
          top={page === "board"}
        />
        {page === "board" ? (
          <div className="rl-skel-ctl">
            <Bar w="260px" h="40px" />
            <Bar w="200px" h="40px" />
            <Bar w="220px" h="40px" />
          </div>
        ) : null}
        <SkelPanel h={page === "quarter" ? 200 : 440} />
        <SkelRows n={page === "board" ? 8 : 5} />
      </>
    )}
  </div>
);

/** Once the market resolves: what each winning outcome paid (the app's ResolvedBanner, in winner parts). */
export const ResolvedBanner: React.FC = () => {
  const { data } = useBoardSnapshot();
  const shares = payoutShares(
    data?.market.payoutNumerators,
    data?.winningOutcomes,
  );
  if (!data?.winningOutcomes?.some(Boolean) || !shares) return null;
  const winners = data.market.outcomes
    .map((name, i) => ({ name, share: shares[i] ?? 0 }))
    .filter((o) => o.share > 0);
  if (!winners.length) return null;
  return (
    <section className="rl-resolved" aria-label="Market resolved">
      <p className="rl-resolved-h">Market resolved</p>
      <ul>
        {winners.map((o) => (
          <li key={o.name}>
            <span className="ef-badge ef-badge--pos">
              {o.name} · {formatPd(o.share * 100)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
