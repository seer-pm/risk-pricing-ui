"use client";

import { useId, useState } from "react";

import { EfIcon } from "@seer-pm/ui-kit";
import Link from "next/link";

import { useRawMarketData } from "@/hooks/useMarketData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";

import { formatPd } from "@/utils";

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

/** The winner's quarter switch (risk.js quarterSwitch, .rp-qs) for the React pages. */
export const QuarterSwitch: React.FC<{ current?: string }> = ({ current }) => {
  const q = getRiskPricingMarket()!.quarter;
  const n = next(q);
  const ms = endTime * 1000 - Date.now();
  const ended = ms <= 0;
  const left = (() => {
    const m = Math.floor(ms / 60000);
    const d = Math.floor(m / 1440);
    const h = Math.floor((m % 1440) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m % 60}m`;
  })();
  return (
    <nav className="rp-qs" aria-label="Quarter">
      <Link
        href={`/quarters?q=${q}`}
        aria-current={current === q ? "page" : undefined}
      >
        <b>{quarterLabel(q)}</b>
        <span>{ended ? "trading ended" : `ends in ${left}`}</span>
      </Link>
      <Link
        href={`/quarters?q=${n}`}
        aria-current={current === n ? "page" : undefined}
      >
        <b>{quarterLabel(n)}</b>
        <span>coming soon</span>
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

/** Once the market resolves: what each winning outcome paid (the app's ResolvedBanner, in winner parts). */
export const ResolvedBanner: React.FC = () => {
  const { data } = useRawMarketData();
  const { isResolved, payoutFractions } = useRiskMarketResolution();
  if (!isResolved || !payoutFractions) return null;
  const winners = (data?.marketData?.outcomes ?? [])
    .map((name, i) => ({ name, share: payoutFractions[i] ?? 0 }))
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

