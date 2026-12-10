"use client";

/*
  The winner's classic scripts (vendor/), loaded once in the browser and in their page order:
  ui.js (window.SeerUI), the price chart from infofi.js (window.Infofi.chart), chartkit.js (window.ChartKit).
*/

type SeerUI = {
  sheet: { open: (el: Element | string) => void; close: () => void };
  /** TD 05 dropdown: wires the trigger (click, aria-expanded) and the menu (Escape, arrows, outside click) */
  dropdown: (
    trigger: Element,
    menu: Element,
  ) => { open: () => void; close: (refocus?: boolean) => void } | undefined;
  init: (ctx?: Element) => void;
  toast: (msg: string, o?: { tone?: string }) => void;
  theme: { get: () => "light" | "dark" };
};

declare global {
  interface Window {
    SeerUI?: SeerUI;
  }
}

let loading: Promise<SeerUI> | undefined;

export const loadWinner = () => {
  if (typeof window === "undefined")
    return Promise.reject(new Error("browser only"));
  loading ??= (async () => {
    // @ts-expect-error a classic script: it sets a window global and exports nothing
    await import("./vendor/ui.js");
    // @ts-expect-error a classic script: it sets a window global and exports nothing
    await import("./vendor/infofi-chart.js");
    // @ts-expect-error a classic script: it sets a window global and exports nothing
    await import("./vendor/chartkit.js");
    return window.SeerUI!;
  })();
  return loading;
};

/** Opens a winner sheet (.ef-sheet) the way its own pages do: scrim, focus trap, Escape, slide. */
export const openSheet = (el: Element | null) => {
  if (!el) return;
  loadWinner().then((U) => U.sheet.open(el));
};

export const closeSheet = () => {
  window.SeerUI?.sheet.close();
};
