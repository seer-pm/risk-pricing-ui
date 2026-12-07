"use client";

import { AppFooter, type FooterColumn } from "@seer-pm/ui-kit";

import { useMarketData } from "@/hooks/useMarketData";

/** The app's columns, in the winner's footer (the kit's AppFooter, .ef-footer.if-foot.sa-foot). */
const COLUMNS: FooterColumn[] = [
  {
    title: "Riskline",
    links: [
      { label: "Board", href: "/" },
      { label: "Predict", href: "/predict" },
      { label: "Quarters", href: "/quarters" },
      { label: "History", href: "/history" },
      { label: "Riskline API", href: "/api/v1/risk-pricing" },
    ],
  },
  {
    title: "Build",
    links: [
      { label: "API", href: "https://docs.seer.pm/developers/api" },
      { label: "llms.txt", href: "https://docs.seer.pm/llms.txt" },
      { label: "SDK", href: "https://www.npmjs.com/package/@seer-pm/sdk" },
      { label: "Docs", href: "https://docs.seer.pm" },
      { label: "GitHub", href: "https://github.com/seer-pm/risk-pricing-ui" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Telegram", href: "https://t.me/Seerpredictionmarket" },
      { label: "Discord", href: "https://discord.com/invite/rBEB4MYQwV" },
      { label: "X", href: "https://x.com/seer_pm" },
    ],
  },
];

const Footer: React.FC = () => {
  const { data } = useMarketData();
  const n = data?.outcomes ? data.outcomes.length - 2 : undefined;
  return (
    <AppFooter
      appId="risk"
      columns={COLUMNS}
      note={`Default risk from Riskline's market on Gnosis, solved from its ${n ?? ""}${n ? " " : ""}prices; ratings from Credora.`}
    />
  );
};

export default Footer;
