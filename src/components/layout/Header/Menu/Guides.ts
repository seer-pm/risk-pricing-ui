import { COWSWAP_ETH_TO_XDAI_SWAP_LINK } from "@/consts";
import { advancedUserGuide, beginnerUserGuide } from "@/consts/markets";

/**
 * The links the old Quick Guide dialog offered, now the first group of the top bar's Help menu (and rows
 * in the menu sheet's Help section below 1024px). The two guides are the app's own pages and open in the
 * same tab; only Acquire xDAI leaves the app, in a new tab with the external-link icon.
 */
export const GUIDE_ITEMS: { text: string; url: string; external?: boolean }[] =
  [
    { text: "Beginner User Guide", url: beginnerUserGuide },
    { text: "Advanced User Guide", url: advancedUserGuide },
    {
      text: "Acquire xDAI",
      url: COWSWAP_ETH_TO_XDAI_SWAP_LINK,
      external: true,
    },
  ];
