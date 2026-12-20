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
/** The oldest a price on a page may be: what the CDN may serve (below), and the last read kept for a failure */
const MAX_AGE_S = 900;

/** One read per server for everyone who asks while it runs, and for the minute the CDN would keep it */
const reads = new Map<string, CacheEntry<BoardSnapshot>>();

/** What this server read last, sent with its own `readAt` when the next read fails */
let lastRead: BoardSnapshot | undefined;

/** Counted from the read, so a copy kept here doesn't make the CDN's any older */
const ageOf = (board: BoardSnapshot) =>
  Math.ceil((Date.now() - Date.parse(board.readAt)) / 1000);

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
    lastRead = board;
    const age = ageOf(board);
    return NextResponse.json(board, {
      // A minute fresh, then up to 14 more while the next one is fetched: no price here is ever more than
      // 15 minutes old. An answer with a part missing is kept for half a minute only.
      headers: isComplete(board)
        ? cdnCache(Math.max(1, FRESH_S - age), MAX_AGE_S - FRESH_S)
        : cdnCache(30, 0),
    });
  } catch (e) {
    console.error("board:", e instanceof Error ? e.message : "failed");
    // A passing failure: the last answer, which says when it was read. Past MAX_AGE_S it is an error again, so
    // a failure that stays is never hidden.
    const age = lastRead ? ageOf(lastRead) : MAX_AGE_S;
    if (age < MAX_AGE_S) {
      return NextResponse.json(lastRead, {
        headers: cdnCache(Math.min(30, MAX_AGE_S - age), 0),
      });
    }
    return NextResponse.json(
      { error: "Market data unavailable" },
      { status: 502, headers: NO_STORE },
    );
  }
}
