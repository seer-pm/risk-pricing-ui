/*
  Draws the share picture of every asset page into public/og/ (weeth-v2.jpg): the home card with the asset's
  name in the question. Run it after changing RISK_ASSETS or the card, with Chrome or Edge installed:

    node --experimental-strip-types scripts/share-pictures/draw.mjs

  CHROME=<path> picks the browser. The pictures are committed, so neither the build nor a visitor draws one.
  Not drawn with next/og: in Next 14.2 it fails `next build` on Windows ("Invalid URL").
*/
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { assetPictureFile, RISK_ASSETS } from "../../src/consts/riskAssets.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../public/og");
const chrome = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
if (!chrome) throw new Error("No Chrome found: set CHROME to its path");

const tmp = mkdtempSync(path.join(tmpdir(), "share-pictures-"));
const card = readFileSync(path.join(here, "card.html"), "utf8");
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
mkdirSync(out, { recursive: true });

/** Tries again for 10 seconds, then lets the error out */
const retry = async (fn) => {
  for (let tries = 0; ; tries++) {
    try {
      return await fn();
    } catch (e) {
      if (tries >= 50) throw e;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
};

const wanted = RISK_ASSETS.map(assetPictureFile);

// One headless browser, driven over its DevTools port: --screenshot can only write PNG, five times the size
const profile = path.join(tmp, "profile");
const browser = spawn(
  chrome,
  [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
try {
  const portFile = path.join(profile, "DevToolsActivePort");
  const port = await retry(() => readFileSync(portFile, "utf8").split("\n")[0]);
  const tabs = await retry(async () =>
    (await fetch(`http://127.0.0.1:${port}/json`)).json(),
  );
  const tab = tabs.find((t) => t.type === "page");
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const reply = JSON.parse(data);
    const call = waiting.get(reply.id);
    if (!call) return;
    waiting.delete(reply.id);
    if (reply.error) call.reject(new Error(reply.error.message));
    else call.resolve(reply.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send("Emulation.setDeviceMetricsOverride", {
    width: 1200,
    height: 630,
    deviceScaleFactor: 1,
    mobile: false,
  });
  for (const [i, asset] of RISK_ASSETS.entries()) {
    const page = path.join(tmp, `${i}.html`);
    writeFileSync(
      page,
      card
        .replace("<head>", `<head><base href="${pathToFileURL(here)}/">`)
        .replace(/(<span data-asset>)[^<]*/, (_, tag) => tag + escape(asset))
        .replace("<span data-path>", (tag) => `${tag}/asset/${escape(asset)}`),
    );
    await send("Page.navigate", { url: pathToFileURL(page).href });
    // The card is this asset's, and its font is in
    await retry(async () => {
      const { result } = await send("Runtime.evaluate", {
        awaitPromise: true,
        returnByValue: true,
        expression: `document.fonts.load('500 76px HG').then((f) =>
          f.length > 0 && document.querySelector('[data-asset]').textContent)`,
      });
      if (result.value !== asset) throw new Error(`${asset}: not drawn`);
    });
    const { data } = await send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 90,
    });
    writeFileSync(path.join(out, wanted[i]), Buffer.from(data, "base64"));
    console.log(wanted[i]);
  }
} finally {
  browser.kill();
  await retry(() => rmSync(tmp, { recursive: true, force: true }));
}

const extra = readdirSync(out).filter((f) => !wanted.includes(f));
if (extra.length)
  console.log(`Not in RISK_ASSETS any more: ${extra.join(", ")}`);
