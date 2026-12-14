import React, { FormEvent, useMemo, useState } from "react";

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

import { formatValue, isUndefined } from "@/utils";

import { collateral, DECIMALS } from "@/consts";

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
  const [amount, setAmount] = useState<string>();

  const { address: account } = useAccount();
  const outcomes = useRiskPredictionStore((state) => state.outcomes);
  const { data: outcomeBalances, isLoading: isBalanceLoading } =
    useTokensBalances(
      tradeExecutor,
      outcomes.map(({ outcomeId }) => outcomeId),
    );

  const minMarketBalance = useMemo<bigint>(() => {
    if (!isUndefined(outcomeBalances)) {
      if (outcomeBalances.some((result) => typeof result !== "bigint"))
        return 0n;
      const minResult = outcomeBalances.reduce((acc, curr) =>
        curr! < acc! ? curr : acc,
      );
      return minResult as bigint;
    }
    return 0n;
  }, [outcomeBalances]);

  const tradeExecutorMerge = useTradeExecutorRiskMarketMerge(() => {
    setAmount(undefined);
    toggleIsOpen();
  });

  // The button's own stops. Enter submits without the button, so they are checked there as well.
  const isBlocked =
    !account ||
    !tradeExecutor ||
    tradeExecutorMerge.isPending ||
    isBalanceLoading ||
    minMarketBalance === 0n;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBlocked) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const mergeAmount = data["amount"];

    tradeExecutorMerge.mutate({
      account,
      amount: parseUnits(mergeAmount as string, collateral.decimals),
      tradeExecutor,
      outcomeIds: outcomes.map((outcome) => outcome.outcomeId),
    });
  };

  const handleMaxClick = () => {
    if (minMarketBalance) {
      setAmount(formatUnits(minMarketBalance, DECIMALS));
    }
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Merge project tokens"
      description="Merge project tokens to your account"
      dismissible={!tradeExecutorMerge.isPending}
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
                (minMarketBalance ?? 0n)
                ? "Not enough balance"
                : undefined;
            }}
            message={
              isBalanceLoading
                ? "Loading..."
                : `Available: ${formatValue(minMarketBalance ?? 0n)} sDAI`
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
