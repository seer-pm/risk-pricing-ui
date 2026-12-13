import type { Metadata } from "next";

import { pageMetadata } from "@/consts/metadata";

/** The tab title and share preview (the page itself is a client component): "Predict · Riskline by Seer" */
export const metadata: Metadata = pageMetadata({
  title: "Predict",
  description:
    "Set the yearly default risk you believe for any of Riskline's DeFi assets, and send every estimate in one transaction.",
  path: "/predict",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
