// Cached by the CDN (see below), never by Next: a failed read must not be frozen into a page.
export const dynamic = "force-dynamic";
// The solver runs WORKER_SRC through `new Function`, which edge doesn't allow.
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { getBoardSnapshot, isComplete } from "@/utils/boardSnapshot";
import { cdnCache, NO_STORE } from "@/utils/publicApi";

/** Public market data for the app's own pages: no cookie, no account, the same answer for everyone. */
export async function GET() {
  try {
    const board = await getBoardSnapshot();
    return NextResponse.json(board, {
      // A minute fresh, then up to 14 more while the next one is fetched: no price here is ever more than
      // 15 minutes old. An answer with a part missing is kept for half a minute only.
      headers: isComplete(board) ? cdnCache(60, 840) : cdnCache(30, 0),
    });
  } catch (e) {
    console.error("board:", e instanceof Error ? e.message : "failed");
    return NextResponse.json(
      { error: "Market data unavailable" },
      { status: 502, headers: NO_STORE },
    );
  }
}
