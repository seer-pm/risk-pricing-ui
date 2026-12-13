// Cached by the CDN (see below), never by Next: a failed read must not be frozen into a page.
export const dynamic = "force-dynamic";
// The solver runs WORKER_SRC through `new Function`, which edge doesn't allow.
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import type { BoardSnapshot } from "@/types/board";

import { getBoardSnapshot, isComplete } from "@/utils/boardSnapshot";
import { cached, type CacheEntry } from "@/utils/cached";
import { cdnCache, NO_STORE } from "@/utils/publicApi";

const FRESH_S = 60;

/** One read per server for everyone who asks while it runs, and for the minute the CDN would keep it */
const reads = new Map<string, CacheEntry<BoardSnapshot>>();

/** Public market data for the app's own pages: no cookie, no account, the same answer for everyone. */
export async function GET() {
  try {
    const board = await cached(
      reads,
      "board",
      FRESH_S * 1000,
      getBoardSnapshot,
      isComplete,
    );
    // Counted from the read, so a copy kept here doesn't make the CDN's any older
    const age = Math.ceil((Date.now() - Date.parse(board.readAt)) / 1000);
    return NextResponse.json(board, {
      // A minute fresh, then up to 14 more while the next one is fetched: no price here is ever more than
      // 15 minutes old. An answer with a part missing is kept for half a minute only.
      headers: isComplete(board)
        ? cdnCache(Math.max(1, FRESH_S - age), 840)
        : cdnCache(30, 0),
    });
  } catch (e) {
    console.error("board:", e instanceof Error ? e.message : "failed");
    return NextResponse.json(
      { error: "Market data unavailable" },
      { status: 502, headers: NO_STORE },
    );
  }
}
