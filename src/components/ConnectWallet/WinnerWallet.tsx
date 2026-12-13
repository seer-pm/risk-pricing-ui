"use client";

import { useEffect, useRef } from "react";

import { useAccount, useDisconnect, useSwitchChain } from "wagmi";

import { closeSheet, openSheet } from "@/infofi/winner";
import WinnerSheet from "@/infofi/WinnerSheet";

import { useOpenConnect } from "@/hooks/useOpenConnect";

import { DEFAULT_CHAIN } from "@/consts";

import { CopiableAddressDisplay } from "./AccountDetails";
import {
  AddressOrName,
  ChainDisplay,
  IdenticonOrAvatar,
} from "./AccountDisplay";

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
  const { isConnected, chainId } = useAccount();
  const { openConnect, isOpening } = useOpenConnect(closeSheet);
  const { switchChain } = useSwitchChain();
  const { disconnect } = useDisconnect();
  const sheet = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  useEffect(() => {
    if (!openAtOnce || answered.current) return;
    answered.current = true;
    openConnect();
  }, [openAtOnce, openConnect]);
  const className =
    variant === "pill"
      ? "ef-pill-btn sa-wallet"
      : "ef-btn ef-btn--secondary ef-btn--block";

  if (!isConnected)
    return (
      <button
        type="button"
        className={className}
        aria-busy={isOpening}
        onClick={openConnect}
      >
        {isOpening ? "Opening…" : "Connect wallet"}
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
