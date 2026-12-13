import { useCallback, useEffect, useRef, useState } from "react";

import { useAppKit } from "@reown/appkit/react";
import { useAccount } from "wagmi";

import { COULD_NOT_OPEN, sayProblem } from "@/infofi/winner";

import { sessionRestored } from "@/context/Web3Context";

import { connectAfterPress } from "@/utils/lateLoad";
import { hasSavedSession } from "@/utils/savedWallet";

/** A wallet that doesn't answer must not keep the dialog closed */
const RECONNECT_WAIT_MS = 8_000;

/**
 * Opens the Connect dialog. If the last session is on its way back there is nothing to connect, so a press
 * waits for that first (`isOpening`); a second press opens the dialog regardless.
 */
export const useOpenConnect = (beforeOpen?: () => void) => {
  const { open } = useAppKit();
  const { isConnected, status } = useAccount();
  const [press, setPress] = useState<{
    expected: boolean;
    restored: boolean;
    gaveUp: boolean;
  }>();
  const before = useRef(beforeOpen);
  before.current = beforeOpen;

  useEffect(() => {
    if (!press?.expected) return;
    const mark = (change: { restored: true } | { gaveUp: true }) =>
      setPress((p) => p && { ...p, ...change });
    sessionRestored().finally(() => mark({ restored: true }));
    const id = setTimeout(() => mark({ gaveUp: true }), RECONNECT_WAIT_MS);
    return () => clearTimeout(id);
  }, [press?.expected]);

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
    });
  }, [press, isConnected, status, open]);

  const openConnect = useCallback(
    () =>
      setPress((p) =>
        p
          ? { ...p, gaveUp: true }
          : { expected: hasSavedSession(), restored: false, gaveUp: false },
      ),
    [],
  );
  return { openConnect, isOpening: !!press };
};
