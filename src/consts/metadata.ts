import { Metadata } from "next";

import { RISK_ASSETS } from "./riskAssets";

export const websiteUrl = "https://risk.seer.pm";
export const siteName = "risk.seer.pm";

/** Every tab reads "<page> · Riskline by Seer" (the winner's "History · Notch by Seer"); the board is plain */
const title = "Riskline by Seer";
const description = `How likely is each DeFi asset to default within a year? One Seer market prices ${RISK_ASSETS.length} assets.`;

/** Seer's account on X */
const X_HANDLE = "@seer_pm";

const PICTURE = {
  url: "/seer-og-v2.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Riskline by Seer: how likely is each DeFi asset to default within a year?",
};

export const metadata: Metadata = {
  title: { default: title, template: `%s · ${title}` },
  description,
  metadataBase: new URL(websiteUrl),
  twitter: {
    card: "summary_large_image",
    title,
    description,
    site: X_HANDLE,
    creator: X_HANDLE,
    images: [PICTURE],
  },
  openGraph: {
    title,
    description,
    url: websiteUrl,
    siteName: siteName,
    images: [PICTURE],
    locale: "en_US",
    type: "website",
  },
};

/**
 * A page's tab title, description and share preview. Next replaces the layout's `openGraph` and `twitter` whole
 * instead of merging them, so a page that sets only its title still shares as the home page: every page says it all.
 * Never put a price or a risk in here: Slack and X keep a preview for weeks.
 */
export const pageMetadata = (page: {
  /** The tab reads "<title> · Riskline by Seer" */
  title: string;
  description: string;
  path: string;
  picture?: { url: string; type: string; alt: string };
}): Metadata => {
  const shared = {
    title: `${page.title} · ${title}`,
    description: page.description,
    images: [{ ...PICTURE, ...page.picture }],
  };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { ...metadata.openGraph, ...shared, url: page.path },
    twitter: { ...metadata.twitter, ...shared },
  };
};
