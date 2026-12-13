export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { gnosis } from "viem/chains";

import {
  cdnCache,
  CORS_HEADERS,
  corsPreflight,
  NO_STORE,
} from "@/utils/publicApi";

import { RISK_PRICING_MARKET_ID } from "@/consts/markets";

export const OPTIONS = corsPreflight;

/** The raw pool history. The app's own pages read prices and history from /api/board. */
export async function GET() {
  try {
    const upstream = await fetch(
      `https://app.seer.pm/.netlify/functions/market-chart?marketId=${RISK_PRICING_MARKET_ID}&chainId=${gnosis.id}`,
      { cache: "no-store" },
    );
    if (!upstream.ok) throw new Error(`Market chart (${upstream.status})`);
    return NextResponse.json(
      { data: await upstream.json() },
      { headers: { ...CORS_HEADERS, ...cdnCache(60, 840) } },
    );
  } catch {
    return NextResponse.json(
      { error: "Upstream unavailable" },
      { status: 502, headers: { ...CORS_HEADERS, ...NO_STORE } },
    );
  }
}
