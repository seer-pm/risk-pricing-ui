"use client";

import { useEffect, useRef, useState } from "react";

import { useAppKit } from "@reown/appkit/react";
import { useAccount, useDisconnect, useSwitchChain } from "wagmi";

import { closeSheet, openSheet } from "@/infofi/winner";
import WinnerSheet from "@/infofi/WinnerSheet";

import { sessionRestored } from "@/context/Web3Context";

import { connectAfterLoad } from "@/utils/lateLoad";

import { DEFAULT_CHAIN } from "@/consts";

import { CopiableAddressDisplay } from "./AccountDetails";
import {
  AddressOrName,
  ChainDisplay,
  IdenticonOrAvatar,
} from "./AccountDisplay";

/** A wallet that doesn't answer must not keep the dialog closed */
const RECONNECT_WAIT_MS = 5_000;

/**
 * The wallet in the winner's top bar: its white pill (.ef-pill-btn.sa-wallet) there, its block secondary
 * button in the menu sheet. Same three states as ConnectWallet: connect, switch to Gnosis, the account.
 * The account opens a winner sheet with the address, the chain and Disconnect.
 */
const WinnerWallet: React.FC<{
  variant: "pill" | "menu";
  /** The reader pressed Connect before this code had loaded */
  openAtOnce?: boolean;
}> = ({ variant, openAtOnce }) => {
  const { isConnected, status, chainId } = useAccount();
  const { open } = useAppKit();
  const { switchChain } = useSwitchChain();
  const { disconnect } = useDisconnect();
  const sheet = useRef<HTMLDivElement>(null);
  // Pressed before this code was here. The last session may be on its way back, and then there is nothing to
  // connect: open only once it has not come.
  const [waiting, setWaiting] = useState(!!openAtOnce);
  const [restored, setRestored] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    sessionRestored().then(
      () => live && setRestored(true),
      () => live && setRestored(true),
    );
    const id = setTimeout(() => live && setGaveUp(true), RECONNECT_WAIT_MS);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [waiting]);
  useEffect(() => {
    if (!waiting) return;
    const next = connectAfterLoad({ isConnected, status, restored, gaveUp });
    if (next === "wait") return;
    setWaiting(false);
    if (next === "open") {
      closeSheet();
      open({ view: "Connect" });
    }
  }, [waiting, restored, gaveUp, isConnected, status, open]);
  const className =
    variant === "pill"
      ? "ef-pill-btn sa-wallet"
      : "ef-btn ef-btn--secondary ef-btn--block";

  if (!isConnected)
    return (
      <button
        type="button"
        className={className}
        aria-busy={waiting}
        onClick={() => {
          setWaiting(false);
          closeSheet();
          open({ view: "Connect" });
        }}
      >
        {waiting ? "Opening…" : "Connect wallet"}
      </button>
    );

  if (chainId !== DEFAULT_CHAIN.id)
    return (
      <button
        type="button"
        className={className}
        onClick={() => switchChain?.({ chainId: DEFAULT_CHAIN.id })}
      >
        Switch to {DEFAULT_CHAIN.name}
      </button>
    );

  return (
    <>
      <button
        type="button"
        className={`${className} rl-account`}
        aria-haspopup="dialog"
        aria-label="Account details"
        onClick={() => {
          closeSheet();
          // the menu sheet is closing; let it go before the account opens
          setTimeout(
            () => openSheet(sheet.current),
            variant === "menu" ? 360 : 0,
          );
        }}
      >
        <IdenticonOrAvatar size={20} />
        <AddressOrName />
      </button>
      <WinnerSheet
        ref={sheet}
        title="Account"
        className="rl-account-sheet"
        closeLabel="Close account"
      >
        <div className="rl-account-body">
          <IdenticonOrAvatar size={56} />
          <CopiableAddressDisplay />
          <ChainDisplay />
          <button
            type="button"
            className="ef-btn ef-btn--secondary ef-btn--block"
            onClick={() => {
              closeSheet();
              disconnect();
            }}
          >
            Disconnect
          </button>
        </div>
      </WinnerSheet>
    </>
  );
};

export default WinnerWallet;
