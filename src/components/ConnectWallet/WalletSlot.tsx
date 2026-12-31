"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { COULD_NOT_OPEN, sayProblem } from "@/infofi/winner";

import { useBoardSnapshot } from "@/hooks/useBoardSnapshot";

import { retryWait } from "@/utils/lateLoad";
import { hasSavedSession, savedAddress } from "@/utils/savedWallet";

import { Spin } from "../StateBox";

type Island = typeof import("./WalletIsland").default;

/** After the page has its data, so the wallet code never competes with it */
const whenIdle = (fn: () => void, failures: number) => {
  const start = () =>
    window.requestIdleCallback
      ? window.requestIdleCallback(fn, { timeout: 5_000 })
      : fn();
  const id = setTimeout(start, retryWait(failures));
  return () => clearTimeout(id);
};

/**
 * The wallet button before the wallet code is here. That code is about four fifths of the app's script, and
 * reading the board does not need it, so it comes later: at once for a reader whose wallet is about to come
 * back (the button shows their address meanwhile), else when the page is drawn and the browser is idle, or
 * when the reader reaches for the button. A press before it has loaded opens the dialog as soon as it has.
 */
const WalletSlot: React.FC<{ variant: "pill" | "menu" }> = ({ variant }) => {
  const [Loaded, setLoaded] = useState<{ Island: Island }>();
  const [wanted, setWanted] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [failures, setFailures] = useState(0);
  const pressedRef = useRef(false);
  pressedRef.current = pressed;
  const [address, setAddress] = useState<string>();
  const { isPending } = useBoardSnapshot();

  useLayoutEffect(() => {
    setAddress(savedAddress());
    if (hasSavedSession()) setWanted(true);
  }, []);

  useEffect(
    () =>
      isPending || wanted
        ? undefined
        : whenIdle(() => setWanted(true), failures),
    [isPending, wanted, failures],
  );

  useEffect(() => {
    if (!wanted || Loaded) return;
    let live = true;
    import("./WalletIsland").then(
      (m) => live && setLoaded({ Island: m.default }),
      // Offline, or a deploy replaced the file
      () => {
        if (!live) return;
        if (pressedRef.current) sayProblem(COULD_NOT_OPEN);
        setFailures((n) => n + 1);
        setWanted(false);
        setPressed(false);
      },
    );
    return () => {
      live = false;
    };
  }, [wanted, Loaded]);

  if (Loaded) return <Loaded.Island variant={variant} openAtOnce={pressed} />;

  const load = () => setWanted(true);
  return (
    <button
      type="button"
      className={`rl-wallet-slot ${
        variant === "pill"
          ? "ef-pill-btn sa-wallet"
          : "ef-btn ef-btn--secondary ef-btn--block"
      }`}
      aria-busy={pressed || !!address}
      onPointerEnter={load}
      onFocus={load}
      onClick={() => {
        load();
        setPressed(true);
      }}
    >
      {address ? (
        <span className="rl-wallet-back">
          {`${address.slice(0, 6)}...${address.slice(-5, -1)}`}
        </span>
      ) : (
        <>
          {pressed ? <Spin className="rl-btn-spin" /> : null}
          Connect wallet
        </>
      )}
    </button>
  );
};

export default WalletSlot;
