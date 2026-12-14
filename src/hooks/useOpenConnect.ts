import { useCallback, useEffect, useRef, useState } from "react";

import { useAppKit } from "@reown/appkit/react";
import { getAccount, watchAccount } from "@wagmi/core";
import { useAccount } from "wagmi";

import { COULD_NOT_OPEN, sayProblem } from "@/infofi/winner";
import { config } from "@/wagmiConfig";

import { sessionRestored } from "@/context/Web3Context";

import { connectAfterPress, reconnectWait } from "@/utils/lateLoad";
import { hasSavedSession } from "@/utils/savedWallet";

import { DEFAULT_CHAIN } from "@/consts";

let stopWatching: (() => void) | undefined;

/**
 * A wallet can also come back by itself after the dialog has opened: it has nothing left to ask then. Not part of
 * the hook, because some Connect buttons go away as soon as a wallet is connected. On another network the dialog
 * stays, as Reown uses it to ask for the switch.
 */
const closeOnceConnected = (close: () => unknown) => {
  stopWatching?.();
  const check = () => {
    const { isConnected, chainId } = getAccount(config);
    if (!isConnected) return;
    stopWatching?.();
    if (chainId === DEFAULT_CHAIN.id) close();
  };
  stopWatching = watchAccount(config, { onChange: check });
  check();
};

/**
 * Opens the Connect dialog. If a wallet is on its way back there is nothing to connect, so a press waits for that
 * first (`isOpening`), but not forever: the wallet may not answer. A second press opens the dialog regardless.
 */
export const useOpenConnect = (beforeOpen?: () => void) => {
  const { open, close } = useAppKit();
  const { isConnected, status } = useAccount();
  const [press, setPress] = useState<{
    wait: number;
    restored: boolean;
    gaveUp: boolean;
  }>();
  const before = useRef(beforeOpen);
  before.current = beforeOpen;

  useEffect(() => {
    if (!press?.wait) return;
    const mark = (change: { restored: true } | { gaveUp: true }) =>
      setPress((p) => p && { ...p, ...change });
    sessionRestored().finally(() => mark({ restored: true }));
    const id = setTimeout(() => mark({ gaveUp: true }), press.wait);
    return () => clearTimeout(id);
  }, [press?.wait]);

  useEffect(() => {
    if (!press) return;
    const next = connectAfterPress({ ...press, isConnected, status });
    if (next === "wait") return;
    setPress(undefined);
    if (next === "nothing to do") return;
    before.current?.();
    open({ view: "Connect" }).then(() => {
      // Reown downloads the dialog's own files, and only logs it when one is missing (a deploy replaced it, or
      // the network dropped). The next press tries again.
      if (!document.querySelector("w3m-modal")) sayProblem(COULD_NOT_OPEN);
      else closeOnceConnected(close);
    });
  }, [press, isConnected, status, open, close]);

  const openConnect = useCallback(
    () =>
      setPress((p) =>
        p
          ? { ...p, gaveUp: true }
          : {
              wait: reconnectWait(hasSavedSession()),
              restored: false,
              gaveUp: false,
            },
      ),
    [],
  );
  return { openConnect, isOpening: !!press };
};
