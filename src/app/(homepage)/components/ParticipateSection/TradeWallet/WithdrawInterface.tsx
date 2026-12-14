import React, { FormEvent, useState } from "react";

import { Form } from "@kleros/ui-components-library";
import { Address } from "viem";
import { useAccount, useBalance } from "wagmi";

import { useWithdrawFromTradeExecutor } from "@/hooks/tradeWallet/useWithdrawFromTradeExecutor";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import AmountInput from "@/components/AmountInput";
import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";

import { checkAmount } from "@/utils/amountCheck";

import { DEFAULT_CHAIN } from "@/consts";
import { Tokens, TokenType } from "@/consts/tokens";

interface WithdrawInterfaceProps {
  isOpen: boolean;
  toggleIsOpen: () => void;
  tradeExecutor: Address;
}

export const WithdrawInterface: React.FC<WithdrawInterfaceProps> = ({
  tradeExecutor,
  isOpen,
  toggleIsOpen,
}) => {
  const [amount, setAmount] = useState<bigint>();
  const [selectedToken, setSelectedToken] = useState<TokenType>(TokenType.sDAI);

  const { address: account } = useAccount();

  const { data: balanceToken, isError: isTokenUnreadable } = useTokenBalance({
    address: tradeExecutor,
    token: Tokens[selectedToken].address,
  });
  const { data: balanceXDai, isError: isXDaiUnreadable } = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: tradeExecutor,
  });

  const isXDai = selectedToken === TokenType.xDAI;
  const balance = (isXDai ? balanceXDai : balanceToken)?.value;
  // the account pays the fee, not the Trade Wallet: all of its xDAI can go
  const check = checkAmount({
    amount,
    balance,
    unreadable: isXDai ? isXDaiUnreadable : isTokenUnreadable,
  });

  const withdrawFromTradeExecutor = useWithdrawFromTradeExecutor(() => {
    setAmount(undefined);
    toggleIsOpen();
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    withdrawFromTradeExecutor.isPending ||
    check.isBlocked ||
    balance === 0n;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked || !amount) return;

    withdrawFromTradeExecutor.mutate({
      account,
      tokens: [Tokens[selectedToken].address],
      amounts: [amount],
      isXDai: selectedToken === TokenType.xDAI,
      tradeExecutor,
    });
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Withdraw"
      description="Withdraw from trade wallet to your account"
      dismissible={!withdrawFromTradeExecutor.isPending}
    >
      <Form className="flex flex-col items-center gap-4" onSubmit={onSubmit}>
        <div className="relative w-full">
          <AmountInput
            {...{ setSelectedToken, setAmount, selectedToken }}
            value={amount}
            isWithdraw
            balance={check.spendable}
            problem={check.problem}
            inputProps={{ isReadOnly: withdrawFromTradeExecutor.isPending }}
          />
        </div>

        <DialogActions>
          <GnosisAction
            busy={withdrawFromTradeExecutor.isPending}
            error={withdrawFromTradeExecutor.error}
          >
            <KitButton
              type="submit"
              disabled={isBlocked}
              loading={withdrawFromTradeExecutor.isPending}
            >
              Withdraw
            </KitButton>
          </GnosisAction>
        </DialogActions>
      </Form>
    </KitDialog>
  );
};
