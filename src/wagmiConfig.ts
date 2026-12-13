import { gnosis, mainnet } from "@reown/appkit/networks";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { cookieStorage, createStorage, fallback, http } from "wagmi";

import { GNOSIS_RPC, reownProjectId } from "@/consts";

if (!reownProjectId) {
  throw new Error("Project ID is not defined");
}

export const networks = [gnosis, mainnet];

/** The cookies as the last visit left them. Creating the adapter writes an empty session over wagmi's. */
export const savedCookies =
  typeof document === "undefined" ? "" : document.cookie;

export const wagmiAdapter = new WagmiAdapter({
  storage: createStorage({
    storage: cookieStorage,
  }),
  ssr: true,
  projectId: reownProjectId,
  networks,
  transports: {
    [gnosis.id]: fallback([
      http(GNOSIS_RPC, { batch: true }),
      http("https://rpc.gnosis.gateway.fm", { batch: true }),
    ]),
    [mainnet.id]: fallback([
      http("https://ethereum-rpc.publicnode.com", { batch: true }),
      http("https://eth-mainnet.g.alchemy.com/v2/demo", { batch: true }),
    ]),
  },
});

export const config = wagmiAdapter.wagmiConfig;
