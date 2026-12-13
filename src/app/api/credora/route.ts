export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { fetchCredoraAssets } from "@/utils/credora";
import {
  cdnCache,
  CORS_HEADERS,
  corsPreflight,
  NO_STORE,
} from "@/utils/publicApi";

export const OPTIONS = corsPreflight;

/** Every asset Credora rates. The app's own pages read the ratings from /api/board. */
export async function GET() {
  try {
    return NextResponse.json(await fetchCredoraAssets(), {
      headers: { ...CORS_HEADERS, ...cdnCache(300, 3600) },
    });
  } catch {
    return NextResponse.json(
      {},
      { status: 502, headers: { ...CORS_HEADERS, ...NO_STORE } },
    );
  }
}
