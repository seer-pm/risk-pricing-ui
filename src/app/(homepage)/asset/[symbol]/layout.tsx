import type { Metadata } from "next";

// Nothing in this page depends on the visitor: drawn on the first visit to an asset, then kept by the CDN
export const dynamic = "force-static";

/**
 * The tab title before the page draws, from the address: "USDF default risk · Riskline by Seer". The page
 * (riskline.js) sets it again with the asset's own name once the data is in.
 */
export const generateMetadata = async ({
  params,
}: {
  params: { symbol: string };
}): Promise<Metadata> => ({
  title: `${decodeURIComponent(params.symbol)} default risk`,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
