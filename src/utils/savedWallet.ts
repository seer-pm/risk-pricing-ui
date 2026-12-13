/*
  What the last connection left in this browser, read without the wallet code (wagmi, AppKit: most of the app's
  script). No imports, so the node tests can load it as is.
*/

/** AppKit's own mark in localStorage: it outlives wagmi's cookie, which goes when the browser closes */
const APPKIT_STATUS = "@appkit/connection_status";

/**
 * Runs in <head>, before the first paint: puts the connected account of wagmi's cookie (wagmiConfig.ts) on
 * <html data-wallet>. The pages are the same file for everyone, so they arrive with a "Connect wallet" button;
 * the attribute hides those words (riskline-app.css) from a reader whose wallet is about to come back. It has
 * to be read this early: the wallet code overwrites the cookie as it loads.
 */
export const SAVED_WALLET_SCRIPT =
  "try{var c=document.cookie.match(/(?:^|; )wagmi\\.store=([^;]*)/),s=c&&JSON.parse(c[1]).state," +
  "e=s&&s.connections.value.find(function(x){return x[0]===s.current}),a=e&&e[1].accounts[0];" +
  "if(/^0x[0-9a-fA-F]{40}$/.test(a))document.documentElement.setAttribute('data-wallet',a)}catch(e){}";

/** The account the script above found */
export const savedAddress = () => document.documentElement.dataset.wallet;

/** Whether the wallet code has a session to bring back, so it should load at once */
export const hasSavedSession = () => {
  if (savedAddress()) return true;
  try {
    return localStorage.getItem(APPKIT_STATUS) === "connected";
  } catch {
    return false;
  }
};
