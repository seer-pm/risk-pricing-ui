/*
  Markets that a listed market replaced within its quarter. The quarter page prints the winner's line for
  them (rp-prev): "Replaced an earlier 24-asset Q3 2026 market on 12 Aug 2026." The public API does not
  serve these; it lists RISK_PRICING_MARKETS only. No imports, so the node tests can load it as is.
*/

export interface ReplacedRiskMarket {
  id: string;
  quarter: string;
  /** How many assets it priced */
  assets: number;
  /** The market that took its place */
  replacedBy: string;
}

export const REPLACED_RISK_PRICING_MARKETS: ReplacedRiskMarket[] = [
  {
    // v1: 24 assets, replaced by the 33-asset v2 market (RISK_PRICING_MARKET_ID)
    id: "0x7d386b7c41b8dab6179fc79cf7986a795305b815",
    quarter: "2026-Q3",
    assets: 24,
    replacedBy: "0xc84786B06390F11dED0DD362E27Fc881B540e6F2",
  },
];

/** The market `id` replaced most recently in its quarter, or undefined when it replaced none */
export const previousMarketOf = (
  id: string,
  list: ReplacedRiskMarket[] = REPLACED_RISK_PRICING_MARKETS,
): ReplacedRiskMarket | undefined =>
  list.filter((m) => m.replacedBy.toLowerCase() === id.toLowerCase()).at(-1);
