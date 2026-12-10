"use client";

import { AppFooter, SEER_DESIGN_CREDIT } from "@seer-pm/ui-kit";

import { useMarketData } from "@/hooks/useMarketData";

/**
 * Kleros built and secures Riskline (it started as kleros/futarchy-ui), so its attribution stays: the
 * old footer's "Secured by Kleros" and its X and GitHub links, as plain footer links in the kit's look.
 */
const KLEROS_LINKS = [
  { label: "Secured by Kleros", href: "https://kleros.io" },
  { label: "Kleros on X", href: "https://x.com/kleros_io" },
  { label: "GitHub", href: "https://github.com/kleros/futarchy-ui" },
];

/** The kit footer (the winner's columns are its default); Riskline adds its note and the Kleros credit. */
const Footer: React.FC = () => {
  const { data } = useMarketData();
  const n = data?.outcomes ? data.outcomes.length - 2 : undefined;
  const prices = n ? `${n} prices` : "prices";
  return (
    <AppFooter
      appId="risk"
      note={`Default risk from Riskline's market on Gnosis, solved from its ${prices}; ratings from Credora.`}
      credit={
        <span className="rl-foot-credits">
          <span className="rl-kleros">
            {KLEROS_LINKS.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener">
                {l.label} ↗
              </a>
            ))}
          </span>
          <span>{SEER_DESIGN_CREDIT}</span>
        </span>
      }
    />
  );
};

export default Footer;
