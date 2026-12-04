import React from "react";

import clsx from "clsx";
import Link from "next/link";

import { SeerWordmark } from "@/components/brand";

import { cn } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

import { SEER_APPS } from "../seerApps";

const COLUMNS: {
  title: string;
  links: { label: string; href: string; external?: boolean }[];
}[] = [
  {
    title: "Riskline",
    links: [
      { label: "Board", href: "/" },
      { label: "Predict", href: "/predict" },
      { label: "Quarters", href: "/quarters" },
      { label: "History", href: "/history" },
    ],
  },
  {
    title: "Build",
    links: [
      {
        label: "API",
        href: "https://docs.seer.pm/developers/api",
        external: true,
      },
      {
        label: "llms.txt",
        href: "https://docs.seer.pm/llms.txt",
        external: true,
      },
      {
        label: "SDK",
        href: "https://www.npmjs.com/package/@seer-pm/sdk",
        external: true,
      },
      { label: "Docs", href: "https://docs.seer.pm", external: true },
      { label: "GitHub", href: "https://github.com/seer-pm", external: true },
    ],
  },
  {
    title: "Community",
    links: [
      {
        label: "Telegram",
        href: "https://t.me/Seerpredictionmarket",
        external: true,
      },
      {
        label: "Discord",
        href: "https://discord.com/invite/rBEB4MYQwV",
        external: true,
      },
      { label: "X", href: "https://x.com/seer_pm", external: true },
    ],
  },
];

const linkClass = cn(
  "text-fg-2 hover:text-fg inline-flex min-h-8 items-center rounded-row text-sm transition-colors",
  FOCUS_RING,
);

/** InfoFi footer: the Seer apps switcher, then the Seer brand and link columns. */
const Footer: React.FC = () => (
  <footer className="mx-auto mt-16 w-full max-w-[1280px] shrink-0 px-4 pb-10 md:px-8">
    <div className="border-line border-t pt-8">
      <p className="text-fg mb-3 text-sm font-medium">Seer apps</p>
      <ul className="flex flex-wrap gap-2">
        {SEER_APPS.map((app) => {
          const current = "current" in app;
          return (
            <li key={app.name}>
              <a
                href={app.href}
                target={current ? undefined : "_blank"}
                rel="noreferrer noopener"
                aria-current={current ? "page" : undefined}
                className={clsx(
                  "rounded-card grid min-h-12 content-center px-3 leading-tight transition-colors",
                  current
                    ? "bg-surface shadow-[inset_0_0_0_1.5px_var(--violet)]"
                    : "bg-surface-2 hover:bg-surface-3",
                  FOCUS_RING,
                )}
              >
                <b className="text-fg text-sm font-medium">{app.name}</b>
                <span className="text-fg-2 text-xs">{app.note}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>

    <div className="border-line mt-8 grid gap-8 border-t pt-8 md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
      <div className="max-w-sm">
        <Link
          href="https://seer.pm"
          aria-label="Seer"
          className={cn("text-fg rounded-row inline-flex", FOCUS_RING)}
        >
          <SeerWordmark height={24} />
        </Link>
        <p className="text-fg-2 mt-4 text-sm leading-relaxed">
          Prediction markets on Gnosis, OP Mainnet, Base and Ethereum. Answers
          come from Reality.eth. Kleros arbitrates disputes.
        </p>
      </div>
      {COLUMNS.map(({ title, links }) => (
        <div key={title}>
          <p className="text-fg mb-2 text-sm font-medium">{title}</p>
          <ul className="grid gap-1">
            {links.map(({ label, href, external }) => (
              <li key={label}>
                {external ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={linkClass}
                  >
                    {label}
                    <span aria-hidden="true" className="ml-1 text-xs">
                      ↗
                    </span>
                  </a>
                ) : (
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>

    <p className="text-fg-2 mt-8 text-xs leading-relaxed">
      Default risk from Riskline&apos;s market on Gnosis, solved from its 33
      prices; ratings from Credora. Design: the InfoFi entry to Seer&apos;s
      Rebrand Contest, on the Electric Foundation kit.
    </p>
  </footer>
);

export default Footer;
