import React, { FormEvent, useState } from "react";

import { Form } from "@kleros/ui-components-library";
import { Address } from "viem";
import { useAccount, useBalance } from "wagmi";

import { useWithdrawFromTradeExecutor } from "@/hooks/tradeWallet/useWithdrawFromTradeExecutor";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import AmountInput from "@/components/AmountInput";
import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import { againLabel, TxDone, TxStatus } from "@/components/TxStatus";

import { formatValue } from "@/utils";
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

  const tokenRead = useTokenBalance({
    address: tradeExecutor,
    token: Tokens[selectedToken].address,
  });
  const xDaiRead = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: tradeExecutor,
  });

  const isXDai = selectedToken === TokenType.xDAI;
  const read = isXDai ? xDaiRead : tokenRead;
  const balance = read.data?.value;
  // the account pays the fee, not the Trade Wallet: all of its xDAI can go
  const check = checkAmount({
    amount,
    balance,
    unreadable: read.isError,
  });

  const withdrawFromTradeExecutor = useWithdrawFromTradeExecutor(() => {
    setAmount(undefined);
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

  const { data: sent, variables: order } = withdrawFromTradeExecutor;
  if (sent && order) {
    // what is sent on from the Trade Wallet arrives whole
    const value = `${formatValue(order.amounts[0])} ${selectedToken}`;
    return (
      <KitDialog isOpen={isOpen} onClose={toggleIsOpen} title="Withdraw">
        <TxDone
          title="Withdrawn"
          rows={[
            { label: "From your Trade Wallet", value },
            { label: "Received in your account", value },
          ]}
          hashes={[sent.hash]}
          onDone={toggleIsOpen}
        />
      </KitDialog>
    );
  }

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
            read={read}
            inputProps={{ isReadOnly: withdrawFromTradeExecutor.isPending }}
          />
        </div>

        <TxStatus
          busy={withdrawFromTradeExecutor.isPending}
          error={withdrawFromTradeExecutor.error}
          money="in your Trade Wallet"
        />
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
              {againLabel("Withdraw", withdrawFromTradeExecutor.error)}
            </KitButton>
          </GnosisAction>
        </DialogActions>
      </Form>
    </KitDialog>
  );
};
