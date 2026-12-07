import { beginnerUserGuide, tgLink } from "@/consts/markets";

/** The help links the app's Help menu listed, now rows in the winner's sheet list (Header). */
export const HELP_ITEMS = [
  { text: "Get Help", note: "Telegram", url: tgLink },
  {
    text: "Report a Bug",
    note: "GitHub issues",
    url: "https://github.com/seer-pm/risk-pricing-ui/issues",
  },
  { text: "Give Feedback", note: "Telegram", url: tgLink },
  { text: "App Guide", note: "Beginner guide", url: beginnerUserGuide },
  {
    text: "Crypto Beginner's Guide",
    note: "ethereum.org",
    url: "https://ethereum.org/en/wallets/",
  },
  { text: "FAQ", note: "In the guide", url: beginnerUserGuide },
];
