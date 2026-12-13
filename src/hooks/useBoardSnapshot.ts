"use client";

import { useEffect } from "react";

import { useQuery } from "@tanstack/react-query";

import { useRiskPredictionStore } from "@/store/riskMarketStore";
import type { BoardSnapshot } from "@/types/board";

/** The layout preloads it with this exact address, so the answer is on its way before the scripts are */
export const BOARD_URL = "/api/board";

const MINUTE = 60_000;

/** One read of /api/board for every page and hook. No wallet code: the read-only pages must stay light. */
export const useBoardSnapshot = () => {
  const query = useQuery<BoardSnapshot>({
    // "useMarketData" is the key a finished trade refetches
    queryKey: ["useMarketData"],
    staleTime: MINUTE,
    queryFn: async () => {
      const res = await fetch(BOARD_URL);
      if (!res.ok) throw new Error(`Board request failed (${res.status})`);
      return res.json();
    },
    // The first visitor after a quiet spell gets the CDN's last copy (up to 15 minutes old) while it fetches
    // the next one: ask once more for that. If a number moved, the page offers it ("New numbers are in").
    refetchInterval: ({ state }) =>
      state.data &&
      state.dataUpdateCount === 1 &&
      Date.now() - Date.parse(state.data.readAt) > 2 * MINUTE
        ? 8_000
        : false,
  });

  // The sliders, the trade flow and the CSV read the outcomes from this store
  const outcomes = query.data?.outcomes;
  const setOutcomes = useRiskPredictionStore((state) => state.setOutcomes);
  useEffect(() => {
    if (outcomes) setOutcomes(outcomes);
  }, [outcomes, setOutcomes]);

  return query;
};
