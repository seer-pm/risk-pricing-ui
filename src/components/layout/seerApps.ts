/** One list for the top-bar sheet and the footer switcher, shared with Deep. */
export const SEER_APPS = [
  { name: "Seer", note: "every market", href: "https://app.seer.pm" },
  { name: "Deep", note: "contests for agents", href: "https://deep.seer.pm" },
  {
    name: "Futarchy",
    note: "DAO proposals",
    href: "https://futarchy.seer.pm",
  },
  {
    name: "Opportunity",
    note: "calls for entries",
    href: "https://opportunity.seer.pm",
  },
  {
    name: "Riskline",
    note: "default risk",
    href: "https://risk.seer.pm",
    current: true,
  },
] as const;

export const NAV_ITEMS = [
  { label: "Board", href: "/" },
  { label: "Predict", href: "/predict" },
  { label: "Quarters", href: "/quarters" },
  { label: "History", href: "/history" },
] as const;

export const isNavActive = (pathname: string, href: string) =>
  href === "/"
    ? pathname === "/" || pathname.startsWith("/asset")
    : pathname.startsWith(href);
