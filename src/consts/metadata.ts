import { Metadata } from "next";

export const websiteUrl = "https://risk.seer.pm";
export const siteName = "risk.seer.pm";

/** Every tab reads "<page> · Riskline by Seer" (the winner's "History · Notch by Seer"); the board is plain */
const title = "Riskline by Seer";
const description =
  "How likely is each DeFi asset to default this year? One Seer market prices 33 assets.";

export const metadata: Metadata = {
  title: { default: title, template: `%s · ${title}` },
  description,
  metadataBase: new URL(websiteUrl),
  twitter: {
    card: "summary_large_image",
    title,
    description,
    site: siteName,
    creator: "@seer_pm",
    images: ["seer-og.png"],
  },
  openGraph: {
    title,
    description,
    url: websiteUrl,
    siteName: siteName,
    images: ["seer-og.png"],
    locale: "en_US",
    type: "website",
  },
};
