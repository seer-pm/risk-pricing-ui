"use client";
import React, { useCallback } from "react";

import { Button } from "@kleros/ui-components-library";
import { useAppKitState } from "@reown/appkit/react";
import { useAccount, useSwitchChain } from "wagmi";

import { useOpenConnect } from "@/hooks/useOpenConnect";

import { cn } from "@/utils";

import { DEFAULT_CHAIN } from "@/consts";

import AccountDisplay from "./AccountDisplay";

export const SwitchChainButton: React.FC<{ className?: string }> = ({
  className,
}) => {
  // @ts-expect-error  isLoading is not documented, but exists in the type, might have changed to isPending
  const { switchChain, isLoading } = useSwitchChain();
  const handleSwitch = useCallback(() => {
    if (!switchChain) {
      console.error("Cannot switch network. Please do it manually.");
      return;
    }
    try {
      switchChain({ chainId: DEFAULT_CHAIN.id });
    } catch (err) {
      console.error(err);
    }
  }, [switchChain]);
  return (
    <Button
      text={`Switch to ${DEFAULT_CHAIN.name}`}
      {...{ className }}
      isLoading={isLoading}
      isDisabled={isLoading}
      onPress={handleSwitch}
    />
  );
};

const ConnectButton: React.FC<{ text?: string; className?: string }> = ({
  text,
  className,
}) => {
  const { openConnect } = useOpenConnect();
  const { open: isOpen } = useAppKitState();
  return (
    <Button
      {...{ className }}
      isDisabled={isOpen}
      small
      text={text ?? "Connect"}
      onPress={openConnect}
    />
  );
};

/**
 * InfoFi's top-bar wallet control is a white pill on the kit's elevation rather
 * than a filled primary button; every other call site keeps the default.
 */
const PILL_CLASS = cn(
  "rounded-full! bg-surface! shadow-elev! hover:shadow-elev-hover! h-11! px-4!",
  "[&_.button-text]:text-fg! [&_.button-text]:font-medium! [&_.button-text]:text-sm!",
);

const ConnectWallet: React.FC<{
  text?: string;
  className?: string;
  variant?: "default" | "pill";
}> = ({ className: classNameProp, text, variant = "default" }) => {
  const { isConnected, chainId } = useAccount();
  const className = cn(variant === "pill" && PILL_CLASS, classNameProp);

  if (isConnected) {
    if (chainId !== DEFAULT_CHAIN.id) {
      return <SwitchChainButton {...{ className }} />;
    } else return <AccountDisplay />;
  } else return <ConnectButton {...{ text, className }} />;
};

export default ConnectWallet;
