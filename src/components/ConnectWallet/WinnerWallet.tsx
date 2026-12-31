"use client";

import { useEffect, useRef } from "react";

import { useAccount, useDisconnect } from "wagmi";

import { closeSheet, openSheet } from "@/infofi/winner";
import WinnerSheet from "@/infofi/WinnerSheet";

import { useOpenConnect } from "@/hooks/useOpenConnect";

import { NetworkNote, useOtherNetwork } from "@/components/GnosisAction";
import { Spin } from "@/components/StateBox";

import { CopiableAddressDisplay } from "./AccountDetails";
import {
  AddressOrName,
  ChainDisplay,
  IdenticonOrAvatar,
} from "./AccountDisplay";

/**
 * The wallet in the winner's top bar: its white pill (.ef-pill-btn.sa-wallet) there, its block secondary
 * button in the menu sheet: connect, or the account. The account opens a winner sheet with the address, the
 * chain and Disconnect. A wallet on another network reads everything like any other: it gets a small mark here,
 * and the switch in the sheet.
 */
const WinnerWallet: React.FC<{
  variant: "pill" | "menu";
  /** The reader pressed Connect before this code had loaded */
  openAtOnce?: boolean;
}> = ({ variant, openAtOnce }) => {
  const { isConnected } = useAccount();
  const { openConnect, isOpening } = useOpenConnect(closeSheet);
  const { isElsewhere, network, problem, isAsking, askToSwitch, label } =
    useOtherNetwork();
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
        {isOpening ? <Spin className="mr-2" /> : null}
        Connect wallet
      </button>
    );

  return (
    <>
      <button
        type="button"
        className={`${className} rl-account`}
        aria-haspopup="dialog"
        aria-label={
          isElsewhere
            ? `Account details, wallet on ${network}`
            : "Account details"
        }
        title={isElsewhere ? `Your wallet is on ${network}` : undefined}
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
        {isElsewhere ? (
          <span className="rl-net-dot" aria-hidden="true" />
        ) : null}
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
          {isElsewhere ? (
            <>
              <NetworkNote isAsking={isAsking} problem={problem}>
                You can read everything from here. Predicting and your Trade
                Wallet need Gnosis.
              </NetworkNote>
              <button
                type="button"
                className="ef-btn ef-btn--primary ef-btn--block"
                onClick={askToSwitch}
              >
                {label}
              </button>
            </>
          ) : null}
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
