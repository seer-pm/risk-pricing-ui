"use client";

import { useIsBehindTrade } from "@/hooks/useBoardSnapshot";

/** While the numbers on the page are still from before the reader's own trade */
const BehindTradeNote: React.FC = () =>
  useIsBehindTrade() ? (
    <div className="rl-fresh is-note" role="status">
      <span>
        These numbers are from before your trade. New ones usually take about a
        minute.
      </span>
    </div>
  ) : null;

export default BehindTradeNote;
