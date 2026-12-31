import {
  getAccount,
  signMessage as sign,
  switchChain,
  watchAccount,
  writeContract as write,
} from "@wagmi/core";
import type { Account, Address } from "viem";

import { whileAsking } from "@/store/sentTxStore";
import { config } from "@/wagmiConfig";

import { DEFAULT_CHAIN } from "@/consts";

import { createWalletGuard } from "./walletGuard";

const { switchToGnosis, readyFor } = createWalletGuard({
  gnosis: DEFAULT_CHAIN.id,
  getAccount: () => getAccount(config),
  switchChain: () => switchChain(config, { chainId: DEFAULT_CHAIN.id }),
  watchAccount: (onChange) => watchAccount(config, { onChange }),
});

export { switchToGnosis };

const readyWith = async (account?: Address | Account | null) => {
  if (!account) throw new Error("No account was given to send from.");
  await readyFor(typeof account === "string" ? account : account.address);
};

/*
  Every transaction and signature goes through these two, never straight through wagmi (.eslintrc.json): the
  network and the account are checked at the moment of sending, since a wallet can change both at any time. On
  another network they ask for the switch and go on after it. `account` is the one this was started with: without
  it wagmi takes whichever the wallet is on now.
*/

export const writeContract = (async (c, parameters) => {
  await readyWith(parameters.account);
  return whileAsking("send", () => write(c, parameters));
}) as typeof write;

export const signMessage: typeof sign = async (c, parameters) => {
  await readyWith(parameters.account);
  return whileAsking("sign", () => sign(c, parameters));
};
