/*
  The names the current market (RISK_PRICING_MARKET_ID) prices, in its order, for what is written before any
  data loads: the share previews and their pictures. The pages themselves read the names from the market.
  A new market needs a new list and new pictures (scripts/share-pictures/draw.mjs); an asset missing from it
  shares with the general text and picture.
  No imports, so the node tests can load it as is.
*/
export const RISK_ASSETS = [
  "weETH",
  "stETH",
  "ETH+",
  "bsdETH",
  "rETH",
  "pufETH",
  "PYUSD",
  "RLUSD",
  "USDC",
  "USD1",
  "USDS",
  "USDT",
  "BTCB",
  "solvBTC",
  "tBTC",
  "cbBTC",
  "LBTC",
  "UBTC",
  "GACLO-1",
  "BUIDL-I",
  "JAAA",
  "JTRSY",
  "mF-ONE",
  "STAC",
  "RUSD",
  "USDF",
  "avUSD",
  "NUSD",
  "iUSD",
  "satUSD+",
  "avETH",
  "U",
  "USDO",
];

/** The asset as the market spells it ("weeth" -> "weETH"), or undefined when the market has no such asset */
export const findRiskAsset = (symbol: string) =>
  RISK_ASSETS.find((a) => a.toLowerCase() === symbol.trim().toLowerCase());

/*
  Slack, X and Telegram keep a picture by its address for a long time: when the drawing (scripts/share-pictures)
  changes, raise the version so they fetch the new one.
*/
const PICTURE_VERSION = "v1";

/** "ETH+" -> "eth-plus-v1.jpg" in public/og */
export const assetPictureFile = (asset: string) =>
  `${asset.toLowerCase().replace(/\+/g, "-plus")}-${PICTURE_VERSION}.jpg`;
