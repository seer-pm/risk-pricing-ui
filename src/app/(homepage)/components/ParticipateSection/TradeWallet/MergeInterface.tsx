import React, { FormEvent, useState } from "react";

import { BigNumberField, Form } from "@kleros/ui-components-library";
import clsx from "clsx";
import { Address, formatUnits, parseUnits } from "viem";
import { useAccount } from "wagmi";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { useTradeExecutorRiskMarketMerge } from "@/hooks/tradeWallet/useTradeExecutorRiskMarketMerge";
import { useTokensBalances } from "@/hooks/useTokenBalances";

import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import LightButton from "@/components/LightButton";
import { TxDone, TxStatus } from "@/components/TxStatus";

import { formatValue, isUndefined } from "@/utils";
import { checkAmount, completeSets, refuseMinus } from "@/utils/amountCheck";

import { DECIMALS } from "@/consts";

interface MergeInterfaceProps {
  isOpen: boolean;
  toggleIsOpen: () => void;
  tradeExecutor: Address;
}

const MergeInterface: React.FC<MergeInterfaceProps> = ({
  tradeExecutor,
  isOpen,
  toggleIsOpen,
}) => {
  const [amount, setAmount] = useState<bigint>();

  const { address: account } = useAccount();
  const outcomes = useRiskPredictionStore((state) => state.outcomes);
  const { data: balances, isError } = useTokensBalances(
    tradeExecutor,
    outcomes.map(({ outcomeId }) => outcomeId),
  );

  const sets = completeSets(balances, outcomes.length);
  const check = checkAmount({
    amount,
    balance: sets,
    // a read that failed comes back as an empty list
    unreadable: isError || (!!balances && isUndefined(sets)),
  });

  const tradeExecutorMerge = useTradeExecutorRiskMarketMerge(() => {
    setAmount(undefined);
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    tradeExecutorMerge.isPending ||
    check.isBlocked ||
    sets === 0n;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked || !amount) return;

    tradeExecutorMerge.mutate({
      account,
      amount,
      tradeExecutor,
      outcomeIds: outcomes.map((outcome) => outcome.outcomeId),
    });
  };

  const handleMaxClick = () => {
    if (!isUndefined(check.spendable)) setAmount(check.spendable);
  };

  const { data: sent, variables: order } = tradeExecutorMerge;
  if (sent && order) {
    const value = formatValue(order.amount);
    return (
      <KitDialog
        isOpen={isOpen}
        onClose={toggleIsOpen}
        title="Merge project tokens"
      >
        <TxDone
          title="Merged"
          rows={[
            { label: "You gave", value: `${value} of each project token` },
            { label: "You received", value: `${value} sDAI` },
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
      title="Merge project tokens"
      description="Merge project tokens to your account"
      dismissible={!tradeExecutorMerge.isPending}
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
            isReadOnly={tradeExecutorMerge.isPending}
          />
          <LightButton
            small
            text="Max"
            onPress={handleMaxClick}
            isDisabled={tradeExecutorMerge.isPending}
            className={clsx(
              "absolute -right-1 -bottom-1 px-1 py-0.5",
              "[&_.button-text]:text-klerosUIComponentsPrimaryBlue [&_.button-text]:text-sm",
            )}
          />
        </div>

        <TxStatus
          busy={tradeExecutorMerge.isPending}
          error={tradeExecutorMerge.error}
        />
        <DialogActions>
          <GnosisAction
            busy={tradeExecutorMerge.isPending}
            error={tradeExecutorMerge.error}
          >
            <KitButton
              type="submit"
              disabled={isBlocked}
              loading={tradeExecutorMerge.isPending}
            >
              Merge
            </KitButton>
          </GnosisAction>
        </DialogActions>
      </Form>
    </KitDialog>
  );
};

export default MergeInterface;
