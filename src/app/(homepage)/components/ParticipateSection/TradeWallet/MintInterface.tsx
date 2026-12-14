import React, { FormEvent, useState } from "react";

import { BigNumberField, Form } from "@kleros/ui-components-library";
import clsx from "clsx";
import { Address, formatUnits, parseUnits } from "viem";
import { useAccount } from "wagmi";

import { useTradeExecutorRiskMarketSplit } from "@/hooks/tradeWallet/useTradeExecutorRiskMarketSplit";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import LightButton from "@/components/LightButton";

import { formatValue } from "@/utils";

import { collateral } from "@/consts";

interface MintInterfaceProps {
  isOpen: boolean;
  toggleIsOpen: () => void;
  tradeExecutor: Address;
}

const MintInterface: React.FC<MintInterfaceProps> = ({
  tradeExecutor,
  isOpen,
  toggleIsOpen,
}) => {
  const [amount, setAmount] = useState<string>();

  const { address: account } = useAccount();

  const { data: balanceData, isLoading: isBalanceLoading } = useTokenBalance({
    address: tradeExecutor,
    token: collateral.address,
  });
  const balance =
    balanceData && formatUnits(balanceData.value, balanceData.decimals);

  const tradeExecutorSplit = useTradeExecutorRiskMarketSplit(() => {
    setAmount(undefined);
    toggleIsOpen();
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    tradeExecutorSplit.isPending ||
    isBalanceLoading ||
    balanceData?.value === 0n;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const mintAmount = data["amount"];

    tradeExecutorSplit.mutate({
      account,
      amount: parseUnits(mintAmount as string, collateral.decimals),
      tradeExecutor,
    });
  };

  const handleMaxClick = () => {
    if (balance) {
      setAmount(balance);
    }
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Mint project tokens"
      description="Mint project tokens to your trade wallet"
      dismissible={!tradeExecutorSplit.isPending}
    >
      <Form className="flex flex-col items-center gap-4" onSubmit={onSubmit}>
        <div className="relative w-full">
          <BigNumberField
            isRequired
            className="w-full"
            name="amount"
            value={amount}
            minValue={"0"}
            defaultValue={"0"}
            showFieldError
            validate={(curr) => {
              if (!curr) return null;
              return parseUnits(curr.toString() ?? "0", 18) >
                (balanceData?.value ?? 0n)
                ? "Not enough balance"
                : undefined;
            }}
            message={
              isBalanceLoading
                ? "Loading..."
                : `Available: ${formatValue(balanceData?.value ?? 0n)} sDAI`
            }
            isReadOnly={tradeExecutorSplit.isPending}
          />
          <LightButton
            small
            text="Max"
            onPress={handleMaxClick}
            isDisabled={tradeExecutorSplit.isPending}
            className={clsx(
              "absolute -right-1 -bottom-1 px-1 py-0.5",
              "[&_.button-text]:text-klerosUIComponentsPrimaryBlue [&_.button-text]:text-sm",
            )}
          />
        </div>

        <DialogActions>
          <GnosisAction
            busy={tradeExecutorSplit.isPending}
            error={tradeExecutorSplit.error}
          >
            <KitButton
              type="submit"
              disabled={isBlocked}
              loading={tradeExecutorSplit.isPending}
            >
              Mint
            </KitButton>
          </GnosisAction>
        </DialogActions>
      </Form>
    </KitDialog>
  );
};

export default MintInterface;
