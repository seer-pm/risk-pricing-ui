import { NextResponse } from "next/server";

import { getRiskPricingMarket, RiskPricingMarketInfo } from "@/consts/markets";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

/**
 * Shared caching for an answer that is the same for everyone. Netlify's CDN serves it for `fresh` seconds, then
 * for `stale` more while one request fetches the next one in the background: nothing is ever older than the
 * sum. Browsers always ask the CDN. For good answers only: an error must be sent with NO_STORE.
 */
export const cdnCache = (fresh: number, stale: number) => ({
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${fresh}, stale-while-revalidate=${stale}`,
});

export const NO_STORE = { "Cache-Control": "no-store" };

export const corsPreflight = () =>
  new NextResponse(null, { status: 204, headers: CORS_HEADERS });

/**
 * Wraps a public GET handler: resolves `?market=` against the registry (404
 * for unknown ids, so arbitrary addresses never reach the solver), adds CORS
 * and cache headers, and turns upstream failures into a 502.
 */
export async function servePublicMarketData<T>(
  request: Request,
  load: (market: RiskPricingMarketInfo) => Promise<T>,
) {
  const id = new URL(request.url).searchParams.get("market");
  const market = getRiskPricingMarket(id);
  if (!market) {
    return NextResponse.json(
      { error: `Unknown market ${id}` },
      { status: 404, headers: CORS_HEADERS },
    );
  }
  try {
    return NextResponse.json(await load(market), {
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
        // The CDN leaves the query out of its key unless told: without this, any ?market= got the copy stored
        // for another one, so the 404 above was never reached
        "Netlify-Vary": "query=market",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upstream request failed" },
      { status: 502, headers: { ...CORS_HEADERS, ...NO_STORE } },
    );
  }
}
