import React, { FormEvent, useMemo, useState } from "react";

import { Form } from "@kleros/ui-components-library";
import { Address } from "viem";
import { useAccount, useBalance } from "wagmi";

import { useWithdrawFromTradeExecutor } from "@/hooks/tradeWallet/useWithdrawFromTradeExecutor";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import AmountInput from "@/components/AmountInput";
import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";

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

  const { data: balanceData } = useTokenBalance({
    address: tradeExecutor,
    token: Tokens[selectedToken].address,
  });
  const { data: balanceXDai } = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: tradeExecutor,
  });

  const balance = useMemo(() => {
    if (selectedToken === TokenType.xDAI) {
      return balanceXDai?.value ?? 0n;
    }
    return balanceData?.value ?? 0n;
  }, [balanceXDai, balanceData, selectedToken]);

  const withdrawFromTradeExecutor = useWithdrawFromTradeExecutor(() => {
    setAmount(undefined);
    toggleIsOpen();
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    withdrawFromTradeExecutor.isPending ||
    (selectedToken === TokenType.xDAI ? !balanceXDai : !balanceData) ||
    balance === 0n ||
    // the input already says "Not enough balance", but the button still sent a transaction that could only revert
    (amount ?? 0n) > balance;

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
            balance={balance}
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
