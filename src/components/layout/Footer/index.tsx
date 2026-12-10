"use client";

import { AppFooter } from "@seer-pm/ui-kit";

import { useMarketData } from "@/hooks/useMarketData";

/**
 * Kleros built and secures Riskline (it started as kleros/futarchy-ui), so its attribution stays: the
 * old footer's "Secured by Kleros" and its X and GitHub links. As in Deep's footer, they are the note's
 * second line, under the data-source line; the kit's design credit follows as usual.
 */
const KLEROS_LINKS = [
  { label: "X", href: "https://x.com/kleros_io" },
  { label: "GitHub", href: "https://github.com/kleros/futarchy-ui" },
];

/** The kit footer (the winner's columns are its default); Riskline adds its note and the Kleros line. */
const Footer: React.FC = () => {
  const { data } = useMarketData();
  const n = data?.outcomes ? data.outcomes.length - 2 : undefined;
  const prices = n ? `${n} prices` : "prices";
  return (
    <AppFooter
      appId="risk"
      note={
        <>
          {`Default risk from Riskline's market on Gnosis, solved from its ${prices}; ratings from Credora.`}
          <span className="rl-foot-line">
            Secured by{" "}
            <a
              href="https://kleros.io/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Kleros ↗
            </a>
            {KLEROS_LINKS.map((l) => (
              <span key={l.href}>
                {" · "}
                <a href={l.href} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              </span>
            ))}
          </span>
        </>
      }
    />
  );
};

export default Footer;
