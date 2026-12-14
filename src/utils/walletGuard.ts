/* No imports, so the node tests can load it as is. utils/onGnosis connects it to wagmi. */

export const SWITCH_REFUSED =
  "Your wallet is still on another network. Switch it to Gnosis to go on.";
export const SWITCH_WAITING =
  "Your wallet already has a request waiting. Open the wallet and answer it first.";
export const SWITCH_SILENT =
  "Your wallet hasn’t switched. Open it, choose Gnosis there, then try again.";
export const SWITCH_UNABLE =
  "Your wallet couldn’t switch to Gnosis. Add or choose Gnosis in the wallet itself, or connect another one.";
export const STILL_CONNECTING =
  "Your wallet is still connecting. Try again in a moment.";
export const WALLET_SILENT =
  "Your wallet isn’t answering. Open it and unlock it, or reload this page, then try again.";
export const DISCONNECTED =
  "Your wallet disconnected. Connect it again to go on.";

/** Stopped before anything was asked of the wallet. The message is for the reader. */
export class WalletStopError extends Error {}

/** The wallet no longer holds the account that this was started with */
export class AccountChangedError extends WalletStopError {
  /** The account it was started with, as wallets write it */
  readonly owner: string;
  constructor(account: string) {
    const owner = `${account.slice(0, 6)}…${account.slice(-4)}`;
    super(
      `Your wallet changed accounts. Change it back to ${owner} to go on, or start again with this one.`,
    );
    this.owner = owner;
  }
}

/** What a button that needs the wallet has to ask for first. While something is under way it stays itself. */
export const nextStep = (wallet: {
  busy?: boolean;
  isConnected: boolean;
  isElsewhere: boolean;
}): "connect" | "switch" | "go" => {
  if (wallet.busy) return "go";
  if (!wallet.isConnected) return "connect";
  return wallet.isElsewhere ? "switch" : "go";
};

/**
 * Why a wallet did not switch, in plain words. wagmi reports a wallet that can't add Gnosis as "User rejected"
 * too, with the wallet's own answer inside, so the innermost error decides.
 */
export const switchProblem = (error: unknown): string => {
  type Nested = { code?: number; message?: string; cause?: unknown };
  let inner = error as Nested | undefined;
  for (let depth = 0; depth < 10 && inner?.cause; depth++)
    inner = inner.cause as Nested;
  const message = inner?.message ?? "";
  // JSON-RPC "resource unavailable": the wallet shows the first request still
  if (inner?.code === -32002) return SWITCH_WAITING;
  if (inner?.code === 4001 || /reject|denied|cancel/i.test(message))
    return SWITCH_REFUSED;
  return SWITCH_UNABLE;
};

type Account = {
  isConnected: boolean;
  addresses?: readonly string[];
  chainId?: number;
  connector?: { getChainId?: () => Promise<number> };
};

export const createWalletGuard = ({
  gnosis,
  getAccount,
  switchChain,
  watchAccount,
  // Some wallets never answer, and the button that asked must come back
  answerMs = 60_000,
}: {
  gnosis: number;
  getAccount: () => Account;
  switchChain: () => Promise<unknown>;
  watchAccount: (onChange: (account: Account) => void) => () => void;
  answerMs?: number;
}) => {
  const inTime = <T>(answer: Promise<T>, message: string) => {
    let timer: ReturnType<typeof setTimeout>;
    return Promise.race([
      answer,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new WalletStopError(message)),
          answerMs,
        );
      }),
    ]).finally(() => clearTimeout(timer));
  };

  /** Asks the wallet itself as well: the app only knows what the wallet has told it */
  const isOnGnosis = async () => {
    const { isConnected, connector, chainId } = getAccount();
    if (!isConnected) throw new WalletStopError(DISCONNECTED);
    // A wallet on its way back is only a name until it answers
    if (!connector?.getChainId) throw new WalletStopError(STILL_CONNECTING);
    return (
      chainId === gnosis &&
      (await inTime(connector.getChainId(), WALLET_SILENT)) === gnosis
    );
  };

  /** Settles once the wallet is on Gnosis, however it got there. Throws WalletStopError if it stays elsewhere. */
  const switchToGnosis = async () => {
    if (await isOnGnosis()) return;
    let unwatch = () => {};
    // the reader can also choose Gnosis in the wallet and leave the request unanswered
    const arrived = new Promise<void>((resolve, reject) => {
      // the app's own idea of the network can be old, e.g. when only the account changed
      unwatch = watchAccount(() => {
        isOnGnosis().then((there) => there && resolve(), reject);
      });
    });
    try {
      await inTime(Promise.race([switchChain(), arrived]), SWITCH_SILENT);
    } catch (e) {
      throw e instanceof WalletStopError
        ? e
        : new WalletStopError(switchProblem(e));
    } finally {
      unwatch();
    }
    // some wallets say yes and stay where they are
    if (!(await isOnGnosis())) throw new WalletStopError(SWITCH_UNABLE);
  };

  const stillHolds = (account: string) => {
    const { isConnected, addresses } = getAccount();
    if (!isConnected) throw new WalletStopError(DISCONNECTED);
    if (!addresses?.some((a) => a.toLowerCase() === account.toLowerCase()))
      throw new AccountChangedError(account);
  };

  /** Right before something is sent or signed for `account` */
  const readyFor = async (account: string) => {
    stillHolds(account);
    await switchToGnosis();
    // the switch can take a minute
    stillHolds(account);
  };

  return { switchToGnosis, readyFor };
};
