"use client";

import { AppFooter } from "@seer-pm/ui-kit";

import { useMarketData } from "@/hooks/useMarketData";

/** The kit footer (the winner's columns are its default); Riskline adds only its note. */
const Footer: React.FC = () => {
  const { data } = useMarketData();
  const n = data?.outcomes ? data.outcomes.length - 2 : undefined;
  const prices = n ? `${n} prices` : "prices";
  return (
    <AppFooter
      appId="risk"
      note={`Default risk from Riskline's market on Gnosis, solved from its ${prices}; ratings from Credora.`}
    />
  );
};

export default Footer;
