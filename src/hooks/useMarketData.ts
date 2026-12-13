"use client";
import { useMemo } from "react";

import { deserializeMarket } from "@/types/market-types";

import { useBoardSnapshot } from "./useBoardSnapshot";

export type { RiskPricingOutcome } from "@/types/board";

/** The market and its outcomes, with the default risks their prices imply (solved on the server) */
export const useMarketData = () => {
  const { data: board, ...query } = useBoardSnapshot();
  const data = useMemo(
    () =>
      board && {
        marketData: deserializeMarket(board.market),
        outcomes: board.outcomes,
      },
    [board],
  );
  return { ...query, data };
};
