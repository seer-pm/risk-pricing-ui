"use client";

import { useEffect, useRef } from "react";

import { EfIcon } from "@seer-pm/ui-kit";
import Link from "next/link";

import { loadWinner } from "@/infofi/winner";
import { WinnerIcon } from "@/infofi/WinnerIcon";

import { GUIDE_ITEMS } from "./Menu/Guides";

/**
 * The book button in the top bar: the winner's menu dropdown (ui.js dropdown(), .ef-menu with TD 05's reveal)
 * listing the guides. ui.js handles the open state, Escape (focus back on the button), the arrow keys, a click
 * outside and focus leaving. A chosen item closes the menu: the guides open in the same tab (the app's own
 * pages), Acquire xDAI in a new one.
 */
const GuideMenu: React.FC = () => {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const control = useRef<{ close: (refocus?: boolean) => void }>();

  useEffect(() => {
    let live = true;
    loadWinner().then((U) => {
      if (!live || !trigger.current || !menu.current) return;
      // ui.js wires an element once and returns nothing the second time (React's dev double effect)
      control.current =
        U.dropdown(trigger.current, menu.current) ?? control.current;
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="rl-guides rl-extra">
      <button
        ref={trigger}
        type="button"
        className="if-iconbtn"
        aria-label="Guides"
        title="Guides"
        aria-haspopup="menu"
      >
        <WinnerIcon name="book" />
      </button>
      <div
        ref={menu}
        className="ef-menu rl-guides-menu"
        role="menu"
        aria-label="Guides"
        data-origin="top-right"
        hidden
      >
        {GUIDE_ITEMS.map(({ text, url, external }) =>
          external ? (
            <a
              key={text}
              className="ef-menu-item"
              role="menuitem"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => control.current?.close(false)}
            >
              <span>{text}</span>
              <EfIcon name="external-link" label="(opens in a new tab)" />
            </a>
          ) : (
            <Link
              key={text}
              className="ef-menu-item"
              role="menuitem"
              href={url}
              onClick={() => control.current?.close(false)}
            >
              {text}
            </Link>
          ),
        )}
      </div>
    </div>
  );
};

export default GuideMenu;
