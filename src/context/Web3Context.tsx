"use client";

import React, { type ReactNode, useLayoutEffect } from "react";

import { gnosis } from "@reown/appkit/networks";
import { createAppKit } from "@reown/appkit/react";
import { configureRpcProviders } from "@swapr/sdk";
import { hydrate, watchAccount } from "@wagmi/core";
import { cookieToInitialState, WagmiContext, type Config } from "wagmi";

import { savedCookies, wagmiAdapter } from "@/wagmiConfig";

import { createPressHold } from "@/utils/holdPresses";
import { forgetOtherNetwork } from "@/utils/savedNetwork";

import { reownProjectId, GNOSIS_RPC } from "@/consts";
import {
  siteName,
  metadata as websiteMetadata,
  websiteUrl,
} from "@/consts/metadata";

configureRpcProviders({
  [gnosis.id]: GNOSIS_RPC,
});

const metadata = {
  name: siteName,
  description: websiteMetadata.description ?? "",
  url: websiteUrl,
  // Seer's own 96px crow (seer-pm/demo web/public/assets), absolute so wallets can load it
  icons: [`${websiteUrl}/favicon-96x96.png`],
};

const appKitOptions: Parameters<typeof createAppKit>[0] & {
  isNewChainsStale: boolean;
} = {
  adapters: [wagmiAdapter],
  projectId: reownProjectId,
  networks: [gnosis],
  defaultNetwork: gnosis,
  metadata: metadata,
  enableCoinbase: false,
  features: {
    analytics: false,
  },
  // Without this Reown covers every page with "Switch network" while the wallet is on another network. Reading
  // needs no network; what does need Gnosis asks for it itself (utils/onGnosis).
  allowUnsupportedChain: true,
  // wagmi also lists Ethereum, to look up ENS names, but a phone is asked for Gnosis only. Reown takes that gap
  // for a network the session misses, and ended every QR-code session on the next page load.
  isNewChainsStale: false,
};

forgetOtherNetwork(`eip155:${gnosis.id}`, () => window.localStorage);
createAppKit(appKitOptions);

const config = wagmiAdapter.wagmiConfig as Config;

let started = false;
let restored: Promise<void> = Promise.resolve();

/** Settles once the last session has been looked for: "disconnected" means there is none from then on */
export const sessionRestored = () => restored;

/**
 * Brings the last session back, once per page load: the state in wagmi's cookie first, so a connected reader
 * sees their account at once, then the real reconnect. This is what WagmiProvider does on mount; it would do
 * it again for every part below, and each time drop the live connection for the saved copy.
 *
 * Files that only ever load in the browser call it as they load. Waiting for the provider's effect would paint
 * "Connect wallet" for a moment first: wagmi's hooks listen to the store only after the first paint.
 */
export const startWallet = () => {
  if (started || typeof window === "undefined") return;
  started = true;
  // Once for the whole page, before anything can switch: a double click on "Switch to Gnosis" must not press
  // what takes its place (utils/holdPresses)
  const holdPresses = createPressHold({ gnosis: gnosis.id, target: window });
  watchAccount(config, {
    onChange: (now, before) => holdPresses(now.chainId, before.chainId),
  });
  const { onMount } = hydrate(config, {
    initialState: cookieToInitialState(config, savedCookies),
    reconnectOnMount: true,
  });
  restored = onMount();
};

/**
 * Wallet access for the parts of a page that need it: the header's wallet button, the trade card, Predict and
 * the email dialog. Each wraps itself in one, and they share the one wagmi config. It must stay out of the
 * layout and of anything the read-only pages import directly: it brings most of the app's script with it.
 */
const Web3Context: React.FC<{ children: ReactNode }> = ({ children }) => {
  // For Predict, which is also drawn on the server: its first render must not know the account yet
  useLayoutEffect(startWallet, []);
  return (
    <WagmiContext.Provider value={config}>{children}</WagmiContext.Provider>
  );
};

export default Web3Context;
