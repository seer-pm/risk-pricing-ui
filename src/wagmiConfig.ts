import { gnosis, mainnet } from "@reown/appkit/networks";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { cookieStorage, createStorage, fallback, http } from "wagmi";

import { GNOSIS_RPC, reownProjectId } from "@/consts";

export const networks = [gnosis, mainnet];

/** The cookies as the last visit left them. Creating the adapter writes an empty session over wagmi's. */
export const savedCookies =
  typeof document === "undefined" ? "" : document.cookie;

/**
 * Reown has a browser wallet switch to Gnosis as it connects, and a reader who refuses can't connect at all.
 * Reading needs no switch: without a network in the request the wallet connects on the one it is on. Reown's own
 * email wallet (ID_AUTH) is created on the network it is given, so it keeps it.
 */
class AnyNetworkAdapter extends WagmiAdapter {
  public override connect(params: Parameters<WagmiAdapter["connect"]>[0]) {
    return super.connect(
      params.id === "ID_AUTH" ? params : { ...params, chainId: undefined },
    );
  }
}

export const wagmiAdapter = new AnyNetworkAdapter({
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
