import React from "react";

/** What the market counts as a default. Shown as a tooltip and as a disclosure. */
export const DefaultDefinition: React.FC = () => (
  <>
    Default according to the Riskline definition includes:
    <br />• <span className="font-bold">Redemption Failure:</span> inability to
    redeem the asset at expected value for 2 weeks
    <br />• <span className="font-bold">Reserve Insolvency:</span> reserves fall
    1% below issuance value for 7+ days
    <br />• <span className="font-bold">Other structural failures</span>{" "}
    relevant to token mechanics (wrapped assets, LSTs, fiat-backed stablecoins)
    <br />
    <br />
    <span className="font-bold">
      Only defaults occurring during Q3 2026 count.
    </span>{" "}
    Defaults caused by events prior to Q3 do not count.
  </>
);

export const DefaultDisclosure: React.FC<{ id?: string }> = ({ id }) => (
  <details
    id={id}
    className="group bg-surface shadow-elev rounded-card scroll-mt-24"
  >
    <summary className="text-fg flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
      What counts as default
      <svg
        viewBox="0 0 24 24"
        className="text-fg-2 size-4 transition-transform group-open:rotate-180"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </summary>
    <div className="text-fg-2 [&_.font-bold]:text-fg px-4 pb-4 text-sm leading-relaxed [&_.font-bold]:font-medium">
      <DefaultDefinition />
    </div>
  </details>
);
