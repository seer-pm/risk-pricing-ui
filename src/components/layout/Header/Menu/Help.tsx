import { beginnerUserGuide, tgLink } from "@/consts/markets";

/**
 * The help links the app's Help menu listed. They sit in the top bar's one Help menu (HelpMenu), after the
 * guides and Email notifications, and in the menu sheet's Help section below 1024px. The guides themselves
 * are GUIDE_ITEMS.
 */
export const HELP_ITEMS: { text: string; note: string; url: string }[] = [
  { text: "Get help", note: "Telegram", url: tgLink },
  {
    text: "Report a bug",
    note: "GitHub issues",
    url: "https://github.com/seer-pm/risk-pricing-ui/issues",
  },
  { text: "Give feedback", note: "Telegram", url: tgLink },
  {
    text: "Crypto beginner's guide",
    note: "ethereum.org",
    url: "https://ethereum.org/en/wallets/",
  },
  {
    text: "FAQ",
    note: "In the beginner guide",
    url: `${beginnerUserGuide}#common-questions`,
  },
];

/** A link that leaves the app (a new tab, the external-link icon); the guides and the FAQ stay in it */
export const isExternal = (url: string) => /^https?:\/\//.test(url);
