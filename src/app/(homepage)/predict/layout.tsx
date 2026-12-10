import type { Metadata } from "next";

/** The tab title (the page itself is a client component): "Predict · Riskline by Seer" */
export const metadata: Metadata = { title: "Predict" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
