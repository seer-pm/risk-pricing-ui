"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import dynamic from "next/dynamic";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";

import BehindTradeNote from "@/components/BehindTradeNote";
import { useIsBehindTrade } from "@/hooks/useBoardSnapshot";
import { partOr } from "@/utils/lateLoad";
import { useDownloadMarketCsv } from "@/hooks/useDownloadMarketCsv";

import { EMAIL_EVENT } from "@/components/layout/Header";

import {
  advancedUserGuide,
  beginnerUserGuide,
  RISK_PRICING_MARKET_ID,
} from "@/consts/markets";

import { loadWinner } from "../winner";

import { modelSignature } from "./drawGate";
import { useRiskModel } from "./model";
import { ResolvedBanner, RiskSkeleton } from "./parts";
import { mountRiskline } from "./riskline";

// The trade card brings the whole predict flow (wallet, quotes, swaps): only the asset page needs it
/** A deploy replaced the file, or the network dropped: the rest of the page stays */
const TradeCardUnavailable: React.FC<
  React.ComponentProps<typeof import("./AssetTradeCard").default>
> = () => (
  <p className="rl-trade-note" role="status">
    Couldn’t load this part. Reload the page and try again.
  </p>
);

const AssetTradeCard = dynamic(
  () => partOr(import("./AssetTradeCard"), TradeCardUnavailable),
  { ssr: false },
);

// Nothing can be drawn without it: ask as soon as this file runs, not after the first render
if (typeof window !== "undefined") loadWinner().catch(() => {});

export type RiskPageId = "board" | "asset" | "quarter" | "history";

const LINKS = {
  definition: "/quarters#default",
  pricing: advancedUserGuide,
  how: beginnerUserGuide,
  dev: "/api/v1/risk-pricing",
  market: `https://app.seer.pm/markets/100/${RISK_PRICING_MARKET_ID}`,
};

const readLabel = (iso: string) => {
  const d = new Date(iso);
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `Read ${d.getUTCDate()} ${months[d.getUTCMonth()]}, ${hh}:${mm} UTC`;
};

/**
 * One of the winner's risk pages, drawn by its own renderers (riskline.js) from live data. React keeps the
 * parts that are the app's: the trade card on the asset page, the resolved banner, the email modal and the CSV.
 */
const RiskPage: React.FC<{ page: RiskPageId }> = ({ page }) => {
  const { model, assets, query, outcomes } = useRiskModel();
  const behindTrade = useIsBehindTrade();
  const main = useRef<HTMLElement>(null);
  const router = useRouter();
  const search = useSearchParams();
  const params = useParams<{ symbol?: string }>();
  const symbol = params?.symbol ? decodeURIComponent(params.symbol) : "";
  const quarter = page === "quarter" ? (search?.get("q") ?? "") : "";
  const download = useDownloadMarketCsv();
  const downloadRef = useRef(download);
  downloadRef.current = download;

  const [ready, setReady] = useState(false);
  const [noScripts, setNoScripts] = useState(false);
  const [tradeHost, setTradeHost] = useState<HTMLElement | null>(null);
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let live = true;
    loadWinner().then(
      () => live && setReady(true),
      () => live && setNoScripts(true),
    );
    return () => {
      live = false;
    };
  }, []);

  // Draw once the data is in, then keep that drawing: a refetch must not wipe the page (scroll, focus, an open
  // trade card). When a refetch brings numbers that differ from the drawing, a "New prices" pill offers the
  // redraw (R4); the next page draws from the latest model anyway. A failed refetch keeps the last model.
  const settled = !!model;
  const latest = useRef(model);
  latest.current = model;
  const [drawKey, setDrawKey] = useState(0);
  const [drawnSig, setDrawnSig] = useState("");
  const keepScroll = useRef<number | null>(null);
  const sig = modelSignature(model);
  const fresh = settled && drawnSig !== "" && sig !== drawnSig;

  // A layout effect: its cleanup runs before React detaches <main>, so nothing draws into a removed page
  useLayoutEffect(() => {
    const el = main.current;
    const m = latest.current;
    if (!ready || !settled || !m || !el) return;
    const dispose = mountRiskline(m, {
      page,
      main: el,
      symbol,
      param: (k: string) => new URLSearchParams(window.location.search).get(k),
      snapshotLabel: readLabel(m.meta.readAt),
      links: LINKS,
      go: (href: string) => router.push(href),
      onTradeHost: setTradeHost,
      onNotify: () => window.dispatchEvent(new Event(EMAIL_EVENT)),
      onCsv: () => downloadRef.current(),
    });
    setHeroSlot(el.querySelector<HTMLElement>('[data-rl-slot="hero"]'));
    setDrawnSig(modelSignature(m));
    // A redraw asked for from the pill keeps the reader where they were
    if (keepScroll.current !== null) {
      window.scrollTo(0, keepScroll.current);
      keepScroll.current = null;
    }
    return () => {
      setHeroSlot(null);
      dispose();
    };
  }, [ready, settled, page, symbol, quarter, router, drawKey]);

  // The renderers write plain links; route the app's own through Next
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const a = (e.target as Element | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      if (!a.closest("#main, .ef-sheet, .rp-tick")) return;
      const href = a.getAttribute("href") ?? "";
      if (
        !href.startsWith("/") ||
        href.startsWith("/api/") ||
        href.startsWith("//")
      )
        return;
      e.preventDefault();
      window.SeerUI?.sheet.close();
      router.push(href);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);

  const asset = useMemo(
    () => assets?.find((a) => a.name.toLowerCase() === symbol.toLowerCase()),
    [assets, symbol],
  );

  // No market, or no PDs out of its prices: nothing true to draw
  const failed = (query.isError && !model) || (noScripts && !ready);
  return (
    <>
      <main id="main" className="sa-main" ref={main}>
        {failed ? (
          <section className="ef-empty rp-empty">
            <p className="ef-empty-title">Couldn’t load market data.</p>
            <p>
              The market feed is unreachable right now. Your predictions are
              saved in this browser and nothing has been lost.
            </p>
            <p className="rp-empty-go">
              <button
                type="button"
                className="ef-btn ef-btn--secondary"
                onClick={() =>
                  noScripts ? window.location.reload() : query.refetch()
                }
              >
                Try again
              </button>
            </p>
          </section>
        ) : !ready || !settled ? (
          <RiskSkeleton page={page} />
        ) : null}
      </main>
      <BehindTradeNote />
      {fresh && !behindTrade ? (
        <div className="rl-fresh" role="status">
          <span>New numbers are in.</span>
          <button
            type="button"
            className="ef-btn ef-btn--primary ef-btn--sm"
            onClick={() => {
              keepScroll.current = window.scrollY;
              setDrawKey((k) => k + 1);
            }}
          >
            Show them
          </button>
        </div>
      ) : null}
      {heroSlot ? createPortal(<ResolvedBanner />, heroSlot) : null}
      {tradeHost && asset
        ? createPortal(
            <AssetTradeCard outcome={asset.outcome} outcomes={outcomes} />,
            tradeHost,
          )
        : null}
    </>
  );
};

export default RiskPage;
