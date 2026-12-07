"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";

import { useDownloadMarketCsv } from "@/hooks/useDownloadMarketCsv";
import { useRawMarketData } from "@/hooks/useMarketData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";

import { EMAIL_EVENT } from "@/components/layout/Header";
import Loader from "@/components/Loader";

import { formatPd } from "@/utils";

import {
  advancedUserGuide,
  beginnerUserGuide,
  RISK_PRICING_MARKET_ID,
} from "@/consts/markets";

import { loadWinner } from "../winner";

import AssetTradeCard from "./AssetTradeCard";
import { ResolvedBanner } from "./parts";
import { useRiskModel } from "./model";
import { mountRiskline } from "./riskline";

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
  const { model, board } = useRiskModel();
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

  // Redraw only when the numbers change, not on every refetch
  const stable = useRef<{ sig: string; model: typeof model }>();
  const sig = model
    ? JSON.stringify({ ...model, meta: { ...model.meta, readAt: undefined } })
    : "";
  if (!stable.current || stable.current.sig !== sig)
    stable.current = { sig, model };
  const drawn = stable.current.model;

  useEffect(() => {
    const el = main.current;
    if (!ready || !drawn || !el) return;
    const dispose = mountRiskline(drawn, {
      page,
      main: el,
      symbol,
      param: (k: string) => new URLSearchParams(window.location.search).get(k),
      snapshotLabel: readLabel(drawn.meta.readAt),
      links: LINKS,
      go: (href: string) => router.push(href),
      onTradeHost: setTradeHost,
      onNotify: () => window.dispatchEvent(new Event(EMAIL_EVENT)),
      onCsv: () => downloadRef.current(),
    });
    setHeroSlot(el.querySelector<HTMLElement>('[data-rl-slot="hero"]'));
    return () => {
      setHeroSlot(null);
      dispose();
    };
  }, [ready, drawn, page, symbol, quarter, router]);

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

  const failed = board.market.isError;
  return (
    <>
      <main id="main" className="sa-main" ref={main}>
        {failed && !drawn ? (
          <section className="ef-empty rp-empty">
            <p className="ef-empty-title">Couldn&apos;t load market data.</p>
            <p>
              The market feed is unreachable right now. Your predictions are
              saved in this browser and nothing has been lost.
            </p>
            <p className="rp-empty-go">
              <button
                type="button"
                className="ef-btn ef-btn--secondary"
                onClick={() => board.market.refetch()}
              >
                Try again
              </button>
            </p>
          </section>
        ) : !drawn || !ready ? (
          <div className="rl-loading">
            <Loader />
          </div>
        ) : null}
      </main>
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
