import type { Metadata } from "next";

import { pageMetadata } from "@/consts/metadata";
import { assetPictureFile, findRiskAsset } from "@/consts/riskAssets";

// Nothing in this page depends on the visitor: drawn on the first visit to an asset, then kept by the CDN
export const dynamic = "force-static";

/**
 * The tab title and share preview before the page draws, from the address: "USDF default risk · Riskline by Seer",
 * with the asset's own picture (public/og). The page (riskline.js) sets the title again once the data is in.
 * An address the market has no asset for gets the general text: it must not put its own words in our preview.
 */
export const generateMetadata = async ({
  params,
}: {
  params: { symbol: string };
}): Promise<Metadata> => {
  const asset = findRiskAsset(decodeURIComponent(params.symbol));
  if (!asset) {
    return pageMetadata({
      title: "Asset not found",
      description:
        "Riskline's market has no asset by this name. The board lists every asset it prices.",
      path: "/",
    });
  }
  return pageMetadata({
    title: `${asset} default risk`,
    description: `How likely is ${asset} to default within a year? The market's estimate, its history and the Credora rating.`,
    path: `/asset/${encodeURIComponent(asset)}`,
    picture: {
      url: `/og/${assetPictureFile(asset)}`,
      type: "image/jpeg",
      alt: `Riskline by Seer: how likely is ${asset} to default within a year?`,
    },
  });
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
