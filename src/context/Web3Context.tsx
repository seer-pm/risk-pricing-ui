"use client";

import React, { type ReactNode } from "react";

import { gnosis } from "@reown/appkit/networks";
import { createAppKit } from "@reown/appkit/react";
import { configureRpcProviders } from "@swapr/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cookieToInitialState, WagmiProvider, type Config } from "wagmi";

import { wagmiAdapter } from "@/wagmiConfig";

import { forgetOtherNetwork } from "@/utils/savedNetwork";

import { reownProjectId, GNOSIS_RPC } from "@/consts";
import {
  siteName,
  metadata as websiteMetadata,
  websiteUrl,
} from "@/consts/metadata";
const queryClient = new QueryClient();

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
  // wagmi also lists Ethereum, to look up ENS names, but a phone is asked for Gnosis only. Reown takes that gap
  // for a network the session misses, and ended every QR-code session on the next page load. Now only a session
  // that was not on Gnosis ends there, so its owner can connect another wallet.
  isNewChainsStale: forgetOtherNetwork(
    `eip155:${gnosis.id}`,
    () => window.localStorage,
  ),
};

createAppKit(appKitOptions);

interface IWeb3Context {
  children: ReactNode;
  cookies: string | null;
}

const Web3Context: React.FC<IWeb3Context> = ({ children, cookies }) => {
  const initialState = cookieToInitialState(
    wagmiAdapter.wagmiConfig as Config,
    cookies,
  );

  return (
    <WagmiProvider
      config={wagmiAdapter.wagmiConfig as Config}
      {...{ initialState }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
};

export default Web3Context;
