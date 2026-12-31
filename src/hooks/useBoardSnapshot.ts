"use client";

import { useEffect, useSyncExternalStore } from "react";

import { type QueryClient, useQuery } from "@tanstack/react-query";

import { useRiskPredictionStore } from "@/store/riskMarketStore";
import type { BoardSnapshot } from "@/types/board";

import {
  askAgainIn,
  isBehindTrade,
  newerOf,
  refreshLimit,
} from "@/utils/boardFreshness";

/** The layout preloads it with this exact address, so the answer is on its way before the scripts are */
export const BOARD_URL = "/api/board";

const MINUTE = 60_000;

// "useMarketData" is the key a finished trade refetches
const QUERY_KEY = ["useMarketData"];

/** readAt is the server's time: this reader's clock can be minutes off */
let clockOffset = 0;
const serverNow = () => Date.now() + clockOffset;

/* When this reader's last trade went through. Kept in the browser, so a reload right after a trade still knows
   that the numbers it gets may be from before it. */
const TRADED_AT = "riskline:traded-at";
let tradedAt: number | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getTradedAt = () => {
  if (tradedAt === undefined) {
    try {
      tradedAt = Number(localStorage.getItem(TRADED_AT)) || 0;
    } catch {
      tradedAt = 0;
    }
  }
  return tradedAt;
};
export const markTraded = () => {
  tradedAt = serverNow();
  try {
    localStorage.setItem(TRADED_AT, String(tradedAt));
  } catch {
    // private browsing: known until the page is closed
  }
  listeners.forEach((listener) => listener());
};
const useTradedAt = () => useSyncExternalStore(subscribe, getTradedAt, () => 0);

/** One read of /api/board for every page and hook. No wallet code: the read-only pages must stay light. */
export const useBoardSnapshot = () => {
  const traded = useTradedAt();
  const query = useQuery<BoardSnapshot>({
    queryKey: QUERY_KEY,
    staleTime: MINUTE,
    queryFn: async ({ client, queryKey }) => {
      const res = await fetch(BOARD_URL, {
        signal: refreshLimit(!!client.getQueryData(queryKey)),
      });
      if (!res.ok) throw new Error(`Board request failed (${res.status})`);
      const date = Date.parse(res.headers.get("date") ?? "");
      if (date) clockOffset = date - Date.now();
      return newerOf<BoardSnapshot>(
        await res.json(),
        client.getQueryData(queryKey),
      );
    },
    // If a number moved, the page offers it ("New numbers are in").
    refetchInterval: ({ state }) =>
      askAgainIn(state.data, traded, state.dataUpdateCount, serverNow()),
  });

  // The sliders, the trade flow and the CSV read the outcomes from this store
  const outcomes = query.data?.outcomes;
  const setOutcomes = useRiskPredictionStore((state) => state.setOutcomes);
  useEffect(() => {
    if (outcomes) setOutcomes(outcomes);
  }, [outcomes, setOutcomes]);

  return query;
};

/** A question that is never answered is dropped first: a plain refetch would go on waiting for it */
export const askBoardAgain = async (client: QueryClient) => {
  await client.cancelQueries({ queryKey: QUERY_KEY });
  await client.refetchQueries({ queryKey: QUERY_KEY });
};

/** Whether the numbers on the page are still from before this reader's own trade */
export const useIsBehindTrade = () => {
  const { data } = useBoardSnapshot();
  return isBehindTrade(data, useTradedAt());
};

/**
 * Puts the numbers just read from the pools on the page, in the market's outcome order: the trade flow found the
 * page's own too old to trade on.
 */
export const showLiveNumbers = (
  client: QueryClient,
  live: { price: number; probability: number }[],
) =>
  client.setQueryData<BoardSnapshot>(
    QUERY_KEY,
    (board) =>
      board && {
        ...board,
        readAt: new Date(serverNow()).toISOString(),
        livePrices: true,
        outcomes: board.outcomes.map((outcome, index) => ({
          ...outcome,
          ...live[index],
        })),
      },
  );
