"use client";

import { forwardRef, useEffect, useState } from "react";

import { EfIcon } from "@seer-pm/ui-kit";
import { createPortal } from "react-dom";

import { closeSheet } from "./winner";

/**
 * The winner's sheet, as its pages write it: `.ef-sheet.t-panel-slide` with a grab handle, a head and a close
 * button, a child of <body>, hidden until ui.js's sheet.open() shows it over the scrim. Open it with
 * openSheet(ref.current).
 */
const WinnerSheet = forwardRef<
  HTMLDivElement,
  {
    id?: string;
    title: string;
    className?: string;
    closeLabel?: string;
    children: React.ReactNode;
  }
>(({ id, title, className, closeLabel = "Close", children }, ref) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div
      ref={ref}
      id={id}
      className={["ef-sheet t-panel-slide", className]
        .filter(Boolean)
        .join(" ")}
      aria-label={title}
      hidden
    >
      <span className="ef-sheet-grab" aria-hidden="true" />
      <div className="ef-sheet-head">
        <p className="ef-sheet-title">{title}</p>
        <button
          type="button"
          className="if-iconbtn"
          aria-label={closeLabel}
          onClick={closeSheet}
        >
          <EfIcon name="x" />
        </button>
      </div>
      {children}
    </div>,
    document.body,
  );
});
WinnerSheet.displayName = "WinnerSheet";

export default WinnerSheet;
