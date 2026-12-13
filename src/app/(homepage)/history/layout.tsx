import type { Metadata } from "next";

import { pageMetadata } from "@/consts/metadata";

/** The tab title and share preview (the page itself is a client component): "History · Riskline by Seer" */
export const metadata: Metadata = pageMetadata({
  title: "History",
  description:
    "How the market's view of each DeFi asset's default risk has moved since the Riskline market opened.",
  path: "/history",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
