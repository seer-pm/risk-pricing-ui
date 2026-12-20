import React, { FormEvent, useState } from "react";

import { Form } from "@kleros/ui-components-library";
import { Address } from "viem";
import { useAccount, useBalance } from "wagmi";

import { useDepositToTradeExecutor } from "@/hooks/tradeWallet/useDepositToTradeExecutor";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import AmountInput from "@/components/AmountInput";
import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import { TxDone, TxStatus } from "@/components/TxStatus";

import { formatValue } from "@/utils";
import { checkAmount, XDAI_KEPT_FOR_FEE } from "@/utils/amountCheck";
import { netMoves } from "@/utils/txMoves";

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

  const { data: balanceSDai, isError: isSDaiUnreadable } = useTokenBalance({
    address: account,
    token: collateral.address,
  });
  const {
    data: balanceXDai,
    isError: isXDaiUnreadable,
    refetch: refetchXDai,
  } = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: account,
  });

  const depositToTradeExecutor = useDepositToTradeExecutor(() => {
    setAmount(undefined);
    refetchXDai();
  });

  const isXDai = selectedToken === TokenType.xDAI;
  const check = checkAmount({
    amount,
    balance: (isXDai ? balanceXDai : balanceSDai)?.value,
    unreadable: isXDai ? isXDaiUnreadable : isSDaiUnreadable,
    kept: isXDai ? XDAI_KEPT_FOR_FEE : 0n,
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    depositToTradeExecutor.isPending ||
    check.isBlocked;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked || !amount) return;

    depositToTradeExecutor.mutate({
      account,
      token: collateral.address,
      amount,
      tradeExecutor,
      isXDai,
    });
  };

  const { data: sent, variables: order } = depositToTradeExecutor;
  if (sent && order) {
    const added = netMoves([sent.receipt], tradeExecutor).get(
      collateral.address.toLowerCase(),
    );
    return (
      <KitDialog isOpen={isOpen} onClose={toggleIsOpen} title="Deposit">
        <TxDone
          title="Deposited"
          rows={[
            {
              label: "From your account",
              value: `${formatValue(order.amount)} ${order.isXDai ? "xDAI" : "sDAI"}`,
            },
            {
              label: "Added to your Trade Wallet",
              value: `${formatValue(added ?? 0n)} sDAI`,
            },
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
      title="Deposit"
      description="Deposit from your account to trade wallet"
      dismissible={!depositToTradeExecutor.isPending}
    >
      <Form className="flex flex-col items-center gap-4" onSubmit={onSubmit}>
        <div className="relative w-full">
          <AmountInput
            {...{ setSelectedToken, setAmount, selectedToken }}
            value={amount}
            balance={check.spendable}
            problem={check.problem}
          />
        </div>

        <TxStatus
          busy={depositToTradeExecutor.isPending}
          error={depositToTradeExecutor.error}
        />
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
