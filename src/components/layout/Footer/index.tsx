"use client";

import { AppFooter } from "@seer-pm/ui-kit";

import { useMarketData } from "@/hooks/useMarketData";

/** The kit's tagline without naming the arbitrator: Riskline does not mention Kleros anywhere. */
const tagline =
  "Prediction markets on Gnosis, OP Mainnet, Base and Ethereum. Answers come from Reality.eth; disputes go to arbitration.";

/** The kit footer (the winner's columns are its default); Riskline adds its own tagline and note. */
const Footer: React.FC = () => {
  const { data } = useMarketData();
  const n = data?.outcomes ? data.outcomes.length - 2 : undefined;
  const prices = n ? `${n} prices` : "prices";
  return (
    <AppFooter
      appId="risk"
      tagline={tagline}
      note={`Default risk from Riskline's market on Gnosis, solved from its ${prices}; ratings from Credora.`}
    />
  );
};

export default Footer;
