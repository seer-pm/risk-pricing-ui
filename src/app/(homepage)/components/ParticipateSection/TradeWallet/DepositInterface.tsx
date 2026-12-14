import React, { FormEvent, useState } from "react";

import { Form } from "@kleros/ui-components-library";
import { Address } from "viem";
import { useAccount, useBalance } from "wagmi";

import { useDepositToTradeExecutor } from "@/hooks/tradeWallet/useDepositToTradeExecutor";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import AmountInput from "@/components/AmountInput";
import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";

import { isUndefined } from "@/utils";

import { collateral, DEFAULT_CHAIN } from "@/consts";
import { TokenType } from "@/consts/tokens";

interface DepositInterfaceProps {
  isOpen: boolean;
  toggleIsOpen: () => void;
  tradeExecutor: Address;
}

export const DepositInterface: React.FC<DepositInterfaceProps> = ({
  tradeExecutor,
  isOpen,
  toggleIsOpen,
}) => {
  const [amount, setAmount] = useState<bigint>();
  const [selectedToken, setSelectedToken] = useState<TokenType>(TokenType.sDAI);

  const { address: account } = useAccount();

  const { data: balanceSDaiData, isLoading: isBalanceLoading } =
    useTokenBalance({
      address: account,
      token: collateral.address,
    });
  const { data: balanceXDai, refetch: refetchXDai } = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: account,
  });

  const depositToTradeExecutor = useDepositToTradeExecutor(() => {
    toggleIsOpen();
    setAmount(undefined);
    refetchXDai();
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    depositToTradeExecutor.isPending ||
    isBalanceLoading;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked || isUndefined(amount)) return;

    depositToTradeExecutor.mutate({
      account,
      token: collateral.address,
      amount,
      tradeExecutor,
      isXDai: selectedToken === TokenType.xDAI,
    });
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Deposit"
      description="Deposit from your account to trade wallet"
      dismissible={!depositToTradeExecutor.isPending}
    >
      <Form className="flex flex-col items-center gap-4" onSubmit={onSubmit}>
        <div className="relative w-full">
          <AmountInput
            {...{ setSelectedToken, setAmount, selectedToken }}
            value={amount}
            balance={
              selectedToken === TokenType.sDAI
                ? balanceSDaiData?.value
                : balanceXDai?.value
            }
          />
        </div>

        <DialogActions>
          <GnosisAction
            busy={depositToTradeExecutor.isPending}
            error={depositToTradeExecutor.error}
          >
            <KitButton
              type="submit"
              disabled={isBlocked}
              loading={depositToTradeExecutor.isPending}
            >
              Deposit
            </KitButton>
          </GnosisAction>
        </DialogActions>
      </Form>
    </KitDialog>
  );
};
