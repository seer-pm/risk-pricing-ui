"use client";

import { useEffect, useRef } from "react";

import { EfIcon } from "@seer-pm/ui-kit";
import Link from "next/link";

import { loadWinner } from "@/infofi/winner";
import { WinnerIcon } from "@/infofi/WinnerIcon";

import { GUIDE_ITEMS } from "./Menu/Guides";
import { HELP_ITEMS, isExternal } from "./Menu/Help";

const MenuLink: React.FC<{
  text: string;
  url: string;
  note?: string;
  onPick: () => void;
}> = ({ text, url, note, onPick }) =>
  isExternal(url) ? (
    <a
      className="ef-menu-item"
      role="menuitem"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onPick}
    >
      <span>{text}</span>
      {note ? <small>{note}</small> : null}
      <EfIcon name="external-link" label="(opens in a new tab)" />
    </a>
  ) : (
    <Link className="ef-menu-item" role="menuitem" href={url} onClick={onPick}>
      <span>{text}</span>
      {note ? <small>{note}</small> : null}
    </Link>
  );

/**
 * The one Help button in the top bar (design item 6: the winner's bar has no room for three of them): the
 * winner's dropdown (ui.js dropdown(), .ef-menu) with the guides, Email notifications and the help links.
 * ui.js handles the open state, Escape (focus back on the button), the arrow keys, a click outside and focus
 * leaving. A chosen item closes the menu: the guides and the FAQ open in the same tab (the app's own pages),
 * the rest in a new one.
 */
const HelpMenu: React.FC<{ onEmail: () => void }> = ({ onEmail }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const control = useRef<{ close: (refocus?: boolean) => void }>();
  const close = () => control.current?.close(false);

  useEffect(() => {
    let live = true;
    loadWinner().then((U) => {
      if (!live || !trigger.current || !menu.current) return;
      // ui.js wires an element once and returns nothing the second time (React's dev double effect)
      control.current =
        U.dropdown(trigger.current, menu.current) ?? control.current;
    }, console.error);
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="rl-help rl-extra">
      <button
        ref={trigger}
        type="button"
        className="if-iconbtn"
        aria-label="Help"
        title="Help"
        aria-haspopup="menu"
      >
        <WinnerIcon name="help" />
      </button>
      <div
        ref={menu}
        className="ef-menu rl-help-menu"
        role="menu"
        aria-label="Help"
        data-origin="top-right"
        hidden
      >
        <p className="rl-menu-label" role="presentation">
          Guides
        </p>
        {GUIDE_ITEMS.map(({ text, url }) => (
          <MenuLink key={text} text={text} url={url} onPick={close} />
        ))}
        <hr className="rl-menu-sep" role="separator" />
        <button
          type="button"
          className="ef-menu-item"
          role="menuitem"
          onClick={() => {
            control.current?.close(false);
            onEmail();
          }}
        >
          <span>Email notifications</span>
          <WinnerIcon name="mail" />
        </button>
        <hr className="rl-menu-sep" role="separator" />
        <p className="rl-menu-label" role="presentation">
          Help
        </p>
        {HELP_ITEMS.map(({ text, url, note }) => (
          <MenuLink
            key={text}
            text={text}
            url={url}
            note={note}
            onPick={close}
          />
        ))}
      </div>
    </div>
  );
};

export default HelpMenu;
