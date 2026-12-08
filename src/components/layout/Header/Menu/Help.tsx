import { beginnerUserGuide, tgLink } from "@/consts/markets";

/** The help links the app's Help menu listed, now rows in the winner's sheet list (Header). */
export const HELP_ITEMS = [
  { text: "Get help", note: "Telegram", url: tgLink },
  {
    text: "Report a bug",
    note: "GitHub issues",
    url: "https://github.com/seer-pm/risk-pricing-ui/issues",
  },
  { text: "Give feedback", note: "Telegram", url: tgLink },
  { text: "App guide", note: "For beginners", url: beginnerUserGuide },
  {
    text: "Crypto beginner's guide",
    note: "ethereum.org",
    url: "https://ethereum.org/en/wallets/",
  },
  {
    text: "FAQ",
    note: "In the guide",
    url: `${beginnerUserGuide}#common-questions`,
  },
];
