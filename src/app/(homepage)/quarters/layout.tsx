import type { Metadata } from "next";

import { getRiskPricingMarket } from "@/consts/markets";

const [year, q] = (getRiskPricingMarket()?.quarter ?? "").split("-");

/**
 * The tab title before the page draws: the default market's quarter, "Q3 2026 · Riskline by Seer". The page
 * (riskline.js) sets the same form for the quarter it shows, or for the next one ("Q4 2026 · ...").
 */
export const metadata: Metadata = { title: q ? `${q} ${year}` : "Quarters" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
