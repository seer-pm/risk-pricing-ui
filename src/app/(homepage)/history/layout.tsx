import type { Metadata } from "next";

/** The tab title (the page itself is a client component): "History · Riskline by Seer" */
export const metadata: Metadata = { title: "History" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
