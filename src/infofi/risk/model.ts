"use client";

import { useMemo } from "react";

import { ASSET_CATEGORIES } from "@/app/(homepage)/components/RiskPricing/constants";

import { useBoardData } from "@/hooks/useBoardData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";

import type { RiskPricingHistory } from "@/utils/riskPricingSnapshot";

import {
  endTime,
  getRiskPricingMarket,
  RISK_PRICING_MARKET_ID,
} from "@/consts/markets";
import { previousMarketOf } from "@/consts/replacedMarkets";

/*
  The live data in the shape the winner's renderers read (SEER_DATA.risk in the entry): fractions, not percent,
  ISO times. Every number comes from what the app already loads: market PDs (useMarketData), Credora
  (/api/credora), the price history (/api/v1/risk-pricing/history) and the market itself (get-market).
*/

export const RISK_ZONES = [
  { id: "low", label: "LOW", fromPct: 0, toPct: 2 },
  { id: "moderate", label: "MODERATE", fromPct: 2, toPct: 5 },
  { id: "high", label: "HIGH", fromPct: 5, toPct: 10 },
  { id: "critical", label: "CRITICAL", fromPct: 10, toPct: 100 },
];

export const DEFAULT_DEFINITION = (quarterLabel: string) => ({
  intro: "Default according to the Riskline definition includes:",
  rules: [
    {
      name: "Redemption Failure",
      text: "inability to redeem the asset at expected value for 2 weeks",
    },
    {
      name: "Reserve Insolvency",
      text: "reserves fall 1% below issuance value for 7+ days",
    },
    {
      name: "Other structural failures",
      text: "relevant to token mechanics (wrapped assets, LSTs, fiat-backed stablecoins)",
    },
  ],
  window:
    `Only defaults occurring during ${quarterLabel} count. ` +
    `Defaults caused by events prior to ${quarterLabel.split(" ")[0]} do not count.`,
});

const iso = (sec: number) => new Date(sec * 1000).toISOString();
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const quarterLabel = (q: string) => {
  const m = /^(\d{4})-Q(\d)$/.exec(q);
  return m ? `Q${m[2]} ${m[1]}` : q;
};
const quarterStart = (q: string) => {
  const m = /^(\d{4})-Q(\d)$/.exec(q);
  return m
    ? new Date(Date.UTC(+m[1], (+m[2] - 1) * 3, 1)).toISOString()
    : undefined;
};
const nextQuarter = (q: string) => {
  const m = /^(\d{4})-Q(\d)$/.exec(q);
  if (!m) return undefined;
  const y = +m[1] + (+m[2] === 4 ? 1 : 0);
  const n = +m[2] === 4 ? 1 : +m[2] + 1;
  return `${y}-Q${n}`;
};

/**
 * The history API is a 4-hour grid over the whole quarter. The winner's charts draw one point per price
 * change, so keep the first point, every point where any price moved, and the last (the quarter close).
 */
const changePoints = (h: RiskPricingHistory) => {
  const n = h.times.length;
  const series = [h.noToAll.probability, ...h.assets.map((a) => a.pdYearly)];
  const keep: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === n - 1) {
      keep.push(i);
      continue;
    }
    if (series.some((s) => finite(s[i]) && s[i] !== s[i - 1])) keep.push(i);
  }
  return keep;
};

export type RiskModel = ReturnType<typeof buildModel>;

const buildModel = (
  board: ReturnType<typeof useBoardData>,
  resolution: ReturnType<typeof useRiskMarketResolution>,
) => {
  const { assets, noToAll, history, market, credora } = board;
  if (!assets || !noToAll) return undefined;
  const info = getRiskPricingMarket()!;
  const quarter = info.quarter;
  const QL = quarterLabel(quarter);
  const raw = market.data?.marketData as unknown as
    | Record<string, unknown>
    | undefined;

  const h = history.data;
  const keep = h ? changePoints(h) : [];
  let carry = h?.noToAll.probability.find(finite) ?? noToAll.pd / 100;
  const hist = h
    ? {
        from: iso(h.times[0]),
        to: iso(h.times[h.times.length - 1]),
        times: keep.map((i) => iso(h.times[i])),
        noToAllYearly: keep.map((i) => {
          const v = h.noToAll.probability[i];
          if (finite(v)) carry = v;
          return carry;
        }),
        pdYearlyByAsset: Object.fromEntries(
          h.assets.map((a) => [
            a.name,
            keep.map((i) => (finite(a.pdYearly[i]) ? a.pdYearly[i] : null)),
          ]),
        ),
      }
    : {
        from: undefined,
        to: undefined,
        times: [],
        noToAllYearly: [],
        pdYearlyByAsset: {},
      };
  // The last price change before the close
  const lastTrade =
    hist.times.length > 2 ? hist.times[hist.times.length - 2] : hist.from;

  const createdAt = finite(raw?.blockTimestamp)
    ? iso(raw!.blockTimestamp as number)
    : hist.from;
  // Seer reports an unanswered question with a placeholder finalizeTs far in the future (33260976000, year 3024)
  const ANSWER_PLACEHOLDER_AFTER = Date.UTC(2100, 0, 1) / 1000;
  const finalizeTs =
    finite(raw?.finalizeTs) &&
    (raw!.finalizeTs as number) > 0 &&
    (raw!.finalizeTs as number) < ANSWER_PLACEHOLDER_AFTER
      ? (raw!.finalizeTs as number)
      : 0;
  const now = Date.now();
  const tradingEnds = iso(endTime);

  return {
    assets: assets.map((a) => ({
      index: a.outcome.outcomeIndex,
      name: a.name,
      category: a.category,
      price: a.price,
      pdYearly: a.pd / 100,
      pdQuarterly: a.pdQuarter / 100,
      pdYearlyAtFirstPoint:
        a.pdAtOpen !== undefined ? a.pdAtOpen / 100 : undefined,
      credora: a.credora
        ? {
            rating: a.credora.metrics_rating || null,
            ratingType: a.credora.rating_type || "",
            avgRiskScore: a.credora.avg_risk_score,
            url: a.credora.credora_slug
              ? `https://app.credora.network/assets/${a.credora.credora_slug}`
              : undefined,
            slug: a.credora.credora_slug,
            contract: a.credora.address || undefined,
            subScores: a.credora.risk_profiles.map((p) => ({
              metric: p.metric_name,
              score: p.score,
              max: p.max_score,
              content: p.content,
            })),
            note:
              a.credora.credora_slug &&
              a.credora.credora_slug.toLowerCase() !== a.name.toLowerCase()
                ? `Credora rates ${a.name} under '${a.credora.credora_slug}'.`
                : undefined,
          }
        : undefined,
    })),
    noToAll: {
      price: noToAll.outcome.price,
      probabilityYearly: noToAll.pd / 100,
      probabilityQuarterly: noToAll.quarter / 100,
      pdAnyYearly: 1 - noToAll.pd / 100,
    },
    history: hist,
    meta: {
      zones: RISK_ZONES,
      categories: ASSET_CATEGORIES.map(({ id, label }) => ({ id, label })),
      pricesAsOf: lastTrade ?? new Date(market.dataUpdatedAt).toISOString(),
      credoraFetchedAt:
        credora.dataUpdatedAt && credora.data
          ? new Date(credora.dataUpdatedAt).toISOString()
          : undefined,
      readAt: new Date(market.dataUpdatedAt || now).toISOString(),
      credoraFailed: !credora.data && credora.isError,
      historyFailed: !h && history.isError,
    },
    market: {
      id: RISK_PRICING_MARKET_ID,
      chainId: 100,
      chain: "Gnosis",
      collateral: { symbol: "sDAI" },
      outcomeCount: assets.length + 2,
      // The quarter page's "Replaced an earlier N-asset ... market" line (design item 12)
      previousMarket: previousMarketOf(RISK_PRICING_MARKET_ID),
      uiQuestion: `What is the yearly Probability of Default (PD) for the following DeFi assets during ${QL}?`,
      activity: raw
        ? {
            liquidityUSD: raw.liquidityUSD as number | undefined,
            volumeUSD: raw.volumeUSD as number | undefined,
            openInterestUSD: raw.openInterestUSD as number | undefined,
          }
        : undefined,
    },
    period: {
      quarter,
      quarterStart: quarterStart(quarter),
      marketOpened: createdAt,
      lastTrade,
      tradingEnds,
      ended: now > endTime * 1000,
      answeredAt: finalizeTs > 0 ? iso(finalizeTs) : undefined,
      resolved: resolution.isResolved,
      nextQuarter: {
        quarter: nextQuarter(quarter),
        label: quarterLabel(nextQuarter(quarter) ?? ""),
        status: "Coming soon",
      },
      defaultDefinition: DEFAULT_DEFINITION(QL),
    },
  };
};

/** The live risk data in the winner's shape, or undefined while the market loads. */
export const useRiskModel = () => {
  const board = useBoardData();
  const resolution = useRiskMarketResolution();
  const { assets, noToAll, history, market, credora } = board;
  const model = useMemo(
    () => buildModel(board, resolution),
    // board is a fresh object each render; its parts are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      assets,
      noToAll?.pd,
      history.data,
      market.data?.marketData,
      credora.data,
      resolution.isResolved,
    ],
  );
  return { model, board, resolution };
};
