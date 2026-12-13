import type { Metadata } from "next";

import { getRiskPricingMarket } from "@/consts/markets";
import { pageMetadata } from "@/consts/metadata";

const [year, q] = (getRiskPricingMarket()?.quarter ?? "").split("-");
const quarter = q ? `${q} ${year}` : undefined;

/**
 * The tab title before the page draws: the default market's quarter, "Q3 2026 · Riskline by Seer". The page
 * (riskline.js) sets the same form for the quarter it shows, or for the next one ("Q4 2026 · ...").
 */
export const metadata: Metadata = pageMetadata({
  title: quarter ?? "Quarters",
  description: `Riskline's ${quarter ?? "quarterly"} market: its dates, what counts as a default, and the next quarter.`,
  path: "/quarters",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
