"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import dynamic from "next/dynamic";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";

import { useDownloadMarketCsv } from "@/hooks/useDownloadMarketCsv";

import { EMAIL_EVENT } from "@/components/layout/Header";

import {
  advancedUserGuide,
  beginnerUserGuide,
  RISK_PRICING_MARKET_ID,
} from "@/consts/markets";

import { loadWinner } from "../winner";

import { modelSignature, readyToDraw } from "./drawGate";
import { useRiskModel } from "./model";
import { ResolvedBanner, RiskSkeleton } from "./parts";
import { mountRiskline } from "./riskline";

// The trade card brings the whole predict flow (wallet, quotes, swaps): only the asset page needs it
const AssetTradeCard = dynamic(() => import("./AssetTradeCard"), {
  ssr: false,
});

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
  const { model, board, resolution } = useRiskModel();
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
  const [tradeHost, setTradeHost] = useState<HTMLElement | null>(null);
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let live = true;
    loadWinner().then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);

  // Draw once every source has settled (Credora, the history and the on-chain resolution read arrive after
  // the market), then keep that drawing: a refetch must not wipe the page (scroll, focus, an open trade card).
  // When a refetch brings numbers that differ from the drawing, a "New prices" pill offers the redraw (R4);
  // the next page draws from the latest model anyway.
  const solver = board.market.solver;
  const settledNow = readyToDraw({
    hasModel: !!model,
    solver,
    credoraLoading: board.credora.isLoading,
    historyLoading: board.history.isLoading,
    resolutionLoading: resolution.isLoading,
  });
  // Once drawn, stay drawn: a source that failed (no data) and is fetched again on window focus reads
  // "loading" again, which used to put the skeleton back into <main> over the renderers' DOM, wipe the page
  // and leave React removing nodes that were no longer there
  const settledOnce = useRef(false);
  if (settledNow) settledOnce.current = true;
  const settled = settledOnce.current;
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
    () =>
      board.assets?.find((a) => a.name.toLowerCase() === symbol.toLowerCase()),
    [board.assets, symbol],
  );

  // No market, or no PDs out of its prices: nothing true to draw
  const failed = (board.market.isError && !model) || solver === "error";
  return (
    <>
      <main id="main" className="sa-main" ref={main}>
        {failed ? (
          <section className="ef-empty rp-empty">
            <p className="ef-empty-title">
              {solver === "error"
                ? "Couldn’t work out the default risks."
                : "Couldn’t load market data."}
            </p>
            <p>
              {solver === "error"
                ? "The market’s prices loaded, but solving them for default risk failed."
                : "The market feed is unreachable right now."}{" "}
              Your predictions are saved in this browser and nothing has been
              lost.
            </p>
            <p className="rp-empty-go">
              <button
                type="button"
                className="ef-btn ef-btn--secondary"
                onClick={() =>
                  solver === "error"
                    ? window.location.reload()
                    : board.market.refetch()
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
      {fresh ? (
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
            <AssetTradeCard
              outcome={asset.outcome}
              outcomes={board.market.data?.outcomes}
            />,
            tradeHost,
          )
        : null}
    </>
  );
};

export default RiskPage;
