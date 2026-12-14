import {
  getAccount,
  signMessage as sign,
  switchChain,
  watchAccount,
  writeContract as write,
} from "@wagmi/core";

import { config } from "@/wagmiConfig";

import { DEFAULT_CHAIN } from "@/consts";

import {
  STILL_CONNECTING,
  SWITCH_SILENT,
  SWITCH_UNABLE,
  switchProblem,
} from "./networkMessages";

/** Nothing was sent: the wallet is not on Gnosis. The message is for the reader. */
export class NotOnGnosisError extends Error {}

/** How long a wallet gets to answer. Some never do, and the button that asked must come back. */
const ANSWER_MS = 60_000;

/** Asks the wallet itself as well: the app only knows what the wallet has told it */
const isOnGnosis = async () => {
  const { connector, chainId } = getAccount(config);
  return (
    chainId === DEFAULT_CHAIN.id &&
    (await connector?.getChainId()) === DEFAULT_CHAIN.id
  );
};

/** Settles once the wallet is on Gnosis, however it got there. Throws NotOnGnosisError if it stays elsewhere. */
export const switchToGnosis = async () => {
  const { connector, isConnected } = getAccount(config);
  // Not connected: wagmi says so itself
  if (!isConnected) return;
  // A wallet on its way back is only a name until it answers
  if (!connector?.getChainId) throw new NotOnGnosisError(STILL_CONNECTING);
  if (await isOnGnosis()) return;

  let stop = () => {};
  try {
    await Promise.race([
      switchChain(config, { chainId: DEFAULT_CHAIN.id }),
      // the reader can also choose Gnosis in the wallet and leave the request unanswered
      new Promise<void>((resolve, reject) => {
        const unwatch = watchAccount(config, {
          onChange: ({ chainId }) =>
            chainId === DEFAULT_CHAIN.id ? resolve() : undefined,
        });
        const timer = setTimeout(
          () => reject(new NotOnGnosisError(SWITCH_SILENT)),
          ANSWER_MS,
        );
        stop = () => {
          unwatch();
          clearTimeout(timer);
        };
      }),
    ]);
  } catch (e) {
    throw e instanceof NotOnGnosisError
      ? e
      : new NotOnGnosisError(switchProblem(e));
  } finally {
    stop();
  }
  // some wallets say yes and stay where they are
  if (!(await isOnGnosis())) throw new NotOnGnosisError(SWITCH_UNABLE);
};

/*
  Every transaction and signature goes through these two, never straight through wagmi (.eslintrc.json): the
  network is checked at the moment of sending, since a wallet can change it at any time. On another network they
  ask for the switch and go on after it.
*/

export const writeContract = (async (c, parameters) => {
  await switchToGnosis();
  return write(c, parameters);
}) as typeof write;

export const signMessage: typeof sign = async (c, parameters) => {
  await switchToGnosis();
  return sign(c, parameters);
};
