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
import { TxDone, TxStatus } from "@/components/TxStatus";

import { formatValue, isUndefined } from "@/utils";
import { checkAmount, refuseMinus } from "@/utils/amountCheck";

import { collateral, DECIMALS } from "@/consts";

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
  const [amount, setAmount] = useState<bigint>();

  const { address: account } = useAccount();

  const { data: balance, isError: isUnreadable } = useTokenBalance({
    address: tradeExecutor,
    token: collateral.address,
  });
  const check = checkAmount({
    amount,
    balance: balance?.value,
    unreadable: isUnreadable,
  });

  const tradeExecutorSplit = useTradeExecutorRiskMarketSplit(() => {
    setAmount(undefined);
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    tradeExecutorSplit.isPending ||
    check.isBlocked ||
    balance?.value === 0n;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked || !amount) return;

    tradeExecutorSplit.mutate({
      account,
      amount,
      tradeExecutor,
    });
  };

  const handleMaxClick = () => {
    if (!isUndefined(check.spendable)) setAmount(check.spendable);
  };

  const { data: sent, variables: order } = tradeExecutorSplit;
  if (sent && order) {
    const value = formatValue(order.amount);
    return (
      <KitDialog
        isOpen={isOpen}
        onClose={toggleIsOpen}
        title="Mint project tokens"
      >
        <TxDone
          title="Minted"
          rows={[
            { label: "You paid", value: `${value} sDAI` },
            { label: "You received", value: `${value} of each project token` },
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
      title="Mint project tokens"
      description="Mint project tokens to your trade wallet"
      dismissible={!tradeExecutorSplit.isPending}
    >
      <Form className="flex flex-col items-center gap-4" onSubmit={onSubmit}>
        <div className="relative w-full" onBeforeInputCapture={refuseMinus}>
          <BigNumberField
            isRequired
            className="w-full"
            name="amount"
            value={
              isUndefined(amount) ? undefined : formatUnits(amount, DECIMALS)
            }
            onChange={(value) =>
              setAmount(parseUnits(value.toString(), DECIMALS))
            }
            minValue={"0"}
            defaultValue={"0"}
            variant={check.problem ? "error" : undefined}
            message={
              check.problem ??
              (isUndefined(check.spendable)
                ? "Loading..."
                : `Available: ${formatValue(check.spendable)} sDAI`)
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

        <TxStatus
          busy={tradeExecutorSplit.isPending}
          error={tradeExecutorSplit.error}
        />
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
