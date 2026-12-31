"use client";

import { useEffect, useRef, useState } from "react";

import { EfIcon, SeerMark, useTheme } from "@seer-pm/ui-kit";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useToggle } from "react-use";

import {
  closeSheet,
  COULD_NOT_OPEN,
  openSheet,
  sayProblem,
} from "@/infofi/winner";
import WinnerSheet from "@/infofi/WinnerSheet";

import WalletSlot from "@/components/ConnectWallet/WalletSlot";
import { Wait } from "@/components/StateBox";

import { partOr } from "@/utils/lateLoad";

import { isNavActive, NAV_ITEMS } from "../seerApps";

import { GUIDE_ITEMS } from "./Menu/Guides";
import { HELP_ITEMS, isExternal } from "./Menu/Help";

import HelpMenu from "./HelpMenu";

/** A deploy replaced the file, or the network dropped: say so instead of taking the whole page down */
const EmailUnavailable: React.FC<
  React.ComponentProps<
    typeof import("@/components/EmailUpdates/EmailIsland").default
  >
> = ({ toggleIsOpen }) => {
  useEffect(() => {
    sayProblem(COULD_NOT_OPEN);
    toggleIsOpen();
  }, [toggleIsOpen]);
  return null;
};

// The wallet code stays out of the header, which every page loads
const EmailIsland = dynamic(
  () =>
    partOr(import("@/components/EmailUpdates/EmailIsland"), EmailUnavailable),
  {
    ssr: false,
    loading: () => (
      <div className="rl-fresh is-note">
        <Wait>Opening email notifications…</Wait>
      </div>
    ),
  },
);

/** Dispatched on window to open the email notifications modal */
export const EMAIL_EVENT = "riskline:email";

/** The winner's menu sheet lists the Seer apps with a line each (risk.js APPS), Riskline in place of "Notch". */
const MENU_APPS = [
  { name: "Seer", href: "https://app.seer.pm", note: "Ask any question" },
  { name: "Deep", href: "https://deep.seer.pm", note: "Funding contests" },
  { name: "Futarchy", href: "https://futarchy.seer.pm", note: "DAO proposals" },
  {
    name: "Opportunity",
    href: "https://opportunity.seer.pm",
    note: "Open calls",
  },
  { name: "Riskline", href: "/", note: "Default risk", current: true },
  {
    name: "Foresight",
    href: "https://foresight.kleros.io",
    note: "Judgement at scale",
  },
];

/** The theme button, as ui.js draws it: the icon of the theme it switches to. */
const ThemeButton: React.FC = () => {
  const { theme, toggle } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="if-iconbtn"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={toggle}
    >
      {mounted ? <EfIcon name={theme === "dark" ? "sun" : "moon"} /> : null}
    </button>
  );
};

/**
 * The winner's standalone top bar for the risk app (risk.js shell()): "Riskline by Seer", the sections, the
 * Seer app link, the wallet pill, the theme button and, below 1024px, a menu sheet. Riskline adds what the
 * app had in its bar (rl-extra): the Gnosis chain and one Help menu (the guides, email notifications and the
 * help links); below 1024px they move into the menu sheet's Help section.
 */
const Header: React.FC = () => {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [isEmailOpen, toggleEmail] = useToggle(false);
  const menu = useRef<HTMLDivElement>(null);

  // Pages ask for the email modal too (the next quarter's "Tell me when it opens")
  useEffect(() => {
    const onEmail = () => toggleEmail(true);
    window.addEventListener(EMAIL_EVENT, onEmail);
    return () => window.removeEventListener(EMAIL_EVENT, onEmail);
  }, [toggleEmail]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = (onClick?: () => void) =>
    NAV_ITEMS.map(({ label, href }) => (
      <Link
        key={href}
        className="sa-nav-link"
        href={href}
        onClick={onClick}
        aria-current={isNavActive(pathname, href) ? "page" : undefined}
      >
        {label}
      </Link>
    ));

  // Opened from the menu sheet: close it first, the modal takes the screen
  const fromMenu = (fn: () => void) => () => {
    closeSheet();
    fn();
  };

  return (
    <>
      <a className="ef-skip" href="#main">
        Skip to content
      </a>
      <header
        className={scrolled ? "sa-top is-scrolled" : "sa-top"}
        data-sa-top=""
      >
        <div className="sa-top-row">
          <Link
            className="sa-logo"
            href="/"
            aria-label="Riskline by Seer, the board"
          >
            <SeerMark size={24} />
            <span className="sa-name">Riskline</span>
            <span className="sa-by">by Seer</span>
          </Link>
          <nav className="sa-nav" aria-label="Riskline">
            {links()}
          </nav>
          <div className="sa-actions">
            <a className="sa-seer" href="https://app.seer.pm">
              Seer app
            </a>
            <span
              className="if-chain rl-extra"
              data-chain="100"
              title="Every market here runs on Gnosis"
            >
              Gnosis
            </span>
            <WalletSlot variant="pill" />
            <HelpMenu onEmail={() => toggleEmail(true)} />
            <ThemeButton />
            <button
              type="button"
              className="if-iconbtn sa-menu-btn"
              aria-label="Menu"
              aria-haspopup="dialog"
              onClick={() => openSheet(menu.current)}
            >
              <EfIcon name="menu" />
            </button>
          </div>
        </div>
      </header>

      <WinnerSheet
        ref={menu}
        id="sa-menu"
        title="Riskline by Seer"
        className="sa-menu"
        closeLabel="Close menu"
      >
        <nav className="sa-menu-nav" aria-label="Riskline">
          {links(closeSheet)}
        </nav>
        <p className="sa-menu-label">Seer apps</p>
        <ul className="sa-menu-apps">
          {MENU_APPS.map((a) => (
            <li key={a.name}>
              <a href={a.href} aria-current={a.current ? "page" : undefined}>
                <b>{a.name}</b>
                <span>{a.note}</span>
              </a>
            </li>
          ))}
        </ul>
        <WalletSlot variant="menu" />
        {/* Riskline: the app's own controls, in the sheet's list style, after the winner's wallet */}
        {/* Riskline: the top bar's Help menu, as rows in the sheet's list style, after the winner's wallet */}
        <p className="sa-menu-label">Help</p>
        <ul className="sa-menu-apps rl-guide-rows">
          {[...GUIDE_ITEMS, ...HELP_ITEMS].map(({ text, url, ...rest }) => {
            const note = "note" in rest ? rest.note : undefined;
            return (
              <li key={text}>
                {isExternal(url) ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeSheet}
                  >
                    <b>{text}</b>
                    {note ? <span>{note}</span> : null}
                    <EfIcon name="external-link" label="(opens in a new tab)" />
                  </a>
                ) : (
                  <Link
                    href={url}
                    onClick={closeSheet}
                    aria-current={pathname === url ? "page" : undefined}
                  >
                    <b>{text}</b>
                    {note ? <span>{note}</span> : null}
                  </Link>
                )}
              </li>
            );
          })}
          <li>
            <a
              href="#email"
              role="button"
              onClick={(e) => {
                e.preventDefault();
                fromMenu(() => toggleEmail(true))();
              }}
            >
              <b>Email notifications</b>
              <span>Alerts for this market</span>
            </a>
          </li>
        </ul>
      </WinnerSheet>

      {/* mount only while open so the verification polling stops on close */}
      {isEmailOpen ? (
        <EmailIsland isOpen={isEmailOpen} toggleIsOpen={toggleEmail} />
      ) : null}
    </>
  );
};

export default Header;
