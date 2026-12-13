"use client";

import Web3Context, { startWallet } from "@/context/Web3Context";

import WinnerWallet from "./WinnerWallet";

startWallet();

/** The wallet button with the wallet code behind it. Only WalletSlot loads this file, and only by import(). */
const WalletIsland: React.FC<React.ComponentProps<typeof WinnerWallet>> = (
  props,
) => (
  <Web3Context>
    <WinnerWallet {...props} />
  </Web3Context>
);

export default WalletIsland;
