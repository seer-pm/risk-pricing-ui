"use client";

import { useEffect, useRef, useState } from "react";

import { EfIcon, useTheme } from "@seer-pm/ui-kit";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useToggle } from "react-use";

import { closeSheet, openSheet } from "@/infofi/winner";
import { WinnerIcon } from "@/infofi/WinnerIcon";
import WinnerSheet from "@/infofi/WinnerSheet";

import { SeerMark } from "@/components/brand";
import WinnerWallet from "@/components/ConnectWallet/WinnerWallet";
import EmailUpdatesModal from "@/components/EmailUpdates/EmailUpdatesModal";

import { isNavActive, NAV_ITEMS } from "../seerApps";

import { GUIDE_ITEMS } from "./Menu/Guides";
import { HELP_ITEMS } from "./Menu/Help";

import GuideMenu from "./GuideMenu";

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
 * app had in its bar (rl-extra): the Gnosis chain, the guides menu, email notifications and help; below
 * 1024px they move into the menu sheet.
 */
const Header: React.FC = () => {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [isEmailOpen, toggleEmail] = useToggle(false);
  const menu = useRef<HTMLDivElement>(null);
  const help = useRef<HTMLDivElement>(null);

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
            <SeerMark size={34} />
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
            <WinnerWallet variant="pill" />
            <GuideMenu />
            <button
              type="button"
              className="if-iconbtn rl-extra"
              aria-label="Email notifications"
              title="Email notifications"
              onClick={toggleEmail}
            >
              <WinnerIcon name="mail" />
            </button>
            <button
              type="button"
              className="if-iconbtn rl-extra"
              aria-label="Help"
              title="Help"
              aria-haspopup="dialog"
              onClick={() => openSheet(help.current)}
            >
              <WinnerIcon name="help" />
            </button>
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
        <WinnerWallet variant="menu" />
        {/* Riskline: the app's own controls, in the sheet's list style, after the winner's wallet */}
        <p className="sa-menu-label">Guides</p>
        <ul className="sa-menu-apps rl-guide-rows">
          {GUIDE_ITEMS.map(({ text, url, external }) => (
            <li key={text}>
              {external ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeSheet}
                >
                  <b>{text}</b>
                  <EfIcon name="external-link" label="(opens in a new tab)" />
                </a>
              ) : (
                <Link
                  href={url}
                  onClick={closeSheet}
                  aria-current={pathname === url ? "page" : undefined}
                >
                  <b>{text}</b>
                </Link>
              )}
            </li>
          ))}
        </ul>
        <p className="sa-menu-label">Riskline</p>
        <ul className="sa-menu-apps">
          <li>
            <a
              href="#email"
              role="button"
              onClick={(e) => {
                e.preventDefault();
                fromMenu(toggleEmail)();
              }}
            >
              <b>Email notifications</b>
              <span>Alerts for this market</span>
            </a>
          </li>
          <li>
            <a
              href="#help"
              role="button"
              onClick={(e) => {
                e.preventDefault();
                fromMenu(() => openSheet(help.current))();
              }}
            >
              <b>Help</b>
              <span>Questions, bugs, feedback</span>
            </a>
          </li>
        </ul>
      </WinnerSheet>

      <WinnerSheet
        ref={help}
        title="Help"
        className="sa-menu rl-help"
        closeLabel="Close help"
      >
        <ul className="sa-menu-apps">
          {HELP_ITEMS.map(({ text, url, note }) => {
            // The guides are pages of Riskline: they open here, without the outbound arrow
            const external = /^https?:\/\//.test(url);
            return (
              <li key={text}>
                <a
                  href={url}
                  {...(external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  <b>{text}</b>
                  <span>
                    {note}
                    {external ? " ↗" : ""}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </WinnerSheet>

      {/* mount only while open so the verification polling stops on close */}
      {isEmailOpen ? (
        <EmailUpdatesModal isOpen={isEmailOpen} toggleIsOpen={toggleEmail} />
      ) : null}
    </>
  );
};

export default Header;
