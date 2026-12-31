import { useMemo } from "react";

import { BigNumberField, DropdownSelect } from "@kleros/ui-components-library";
import clsx from "clsx";
import { parseUnits, formatUnits } from "viem";

import { cn, formatValue, isUndefined } from "@/utils";
import { refuseMinus } from "@/utils/amountCheck";

import { Tokens, TokenType } from "@/consts/tokens";

import { BalanceWait } from "./BalanceWait";
import LightButton from "./LightButton";

interface IAmountInput {
  setAmount: (amount: bigint) => void;
  setSelectedToken: (token: TokenType) => void;
  defaultValue?: bigint;
  value?: bigint;
  balance?: bigint;
  selectedToken: TokenType;
  className?: string;
  inputProps?: React.ComponentProps<typeof BigNumberField>;
  isWithdraw?: boolean;
  /** Instead of the field's own "Not enough balance." */
  problem?: string;
  /** The reading of the balance, for as long as there is none */
  read: { isError: boolean; isFetching: boolean; refetch: () => unknown };
}

const AmountInput: React.FC<IAmountInput> = ({
  setAmount,
  selectedToken,
  setSelectedToken,
  defaultValue,
  value,
  balance,
  className,
  inputProps,
  isWithdraw,
  problem,
  read,
}) => {
  const notEnoughBalance = useMemo(() => {
    if (!isUndefined(value) && !isUndefined(balance) && value > balance)
      return true;
    return false;
  }, [value, balance]);

  const error =
    problem ?? (notEnoughBalance ? "Not enough balance." : undefined);

  const handleMaxClick = () => {
    if (!isUndefined(balance)) {
      setAmount(balance);
    }
  };

  const items = useMemo(() => {
    const SDAIIcon = Tokens[TokenType.sDAI].Icon;
    const SeerCreditsIcon = Tokens[TokenType.SeerCredits].Icon;
    const tokens = [
      {
        text: "sDAI",
        itemValue: TokenType.sDAI,
        id: TokenType.sDAI,
        icon: <SDAIIcon className="mr-2 size-6" />,
      },
      {
        text: "xDAI",
        itemValue: TokenType.xDAI,
        id: TokenType.xDAI,
        icon: <SDAIIcon className="mr-2 size-6" />,
      },
    ];
    if (isWithdraw) {
      tokens.push(
        ...[
          {
            text: "wxDAI",
            itemValue: TokenType.WXDAI,
            id: TokenType.WXDAI,
            icon: <SDAIIcon className="mr-2 size-6" />,
          },
          {
            text: "Credits",
            itemValue: TokenType.SeerCredits,
            id: TokenType.SeerCredits,
            icon: <SeerCreditsIcon className="mr-2 size-6" />,
          },
        ],
      );
    }
    return tokens;
  }, [isWithdraw]);

  return (
    // Fills its dialog (KitDialog: 440px, or the phone's width), the token picker beside the number
    <div
      className={cn("relative mb-8 w-full", className)}
      onBeforeInputCapture={refuseMinus}
    >
      <div className="border-klerosUIComponentsStroke rounded-base flex h-fit flex-row border">
        <BigNumberField
          isRequired
          className={clsx(
            "inline-block w-auto min-w-0 flex-1",
            "[&_input]:rounded-r-none [&_input]:border-none [&_input]:focus:shadow-none",
          )}
          onChange={(e) => {
            setAmount(parseUnits(e.toString(), 18));
          }}
          minValue={"0"}
          variant={error ? "error" : undefined}
          defaultValue={
            typeof defaultValue !== "undefined"
              ? formatUnits(defaultValue, 18)
              : "0"
          }
          value={
            typeof value !== "undefined" ? formatUnits(value, 18) : undefined
          }
          {...inputProps}
        />
        <DropdownSelect
          className={clsx(
            "[&>button]:bg-klerosUIComponentsMediumBlue [&>button]:h-11.25 [&>button]:w-fit",
            "[&>button]:border-none [&>button]:focus:shadow-none",
            "[&>button]:rounded-l-none",
            "[&>svg]:fill-klerosUIComponentsSecondaryText [&>svg]:size-3",
          )}
          callback={(item) => {
            setSelectedToken(item.itemValue);
          }}
          defaultSelectedKey={selectedToken}
          items={items}
          isDisabled={inputProps?.isReadOnly}
        />
      </div>
      <LightButton
        small
        text="Max"
        onPress={handleMaxClick}
        className={clsx(
          "absolute -right-1 px-1 py-0.5",
          "[&_.button-text]:text-klerosUIComponentsPrimaryBlue [&_.button-text]:text-sm",
        )}
        isDisabled={inputProps?.isReadOnly}
      />
      {isUndefined(balance) ? (
        <span className="text-klerosUIComponentsPrimaryText absolute right-10 left-0 mt-1 text-xs">
          <BalanceWait
            isUnreadable={read.isError}
            isRetrying={read.isFetching}
            onRetry={read.refetch}
          />
        </span>
      ) : error ? (
        <span className="text-red-2 absolute right-10 left-0 text-xs">
          {error}
        </span>
      ) : (
        <span className="text-klerosUIComponentsPrimaryText absolute mt-1 text-xs">
          Available: {formatValue(balance)}
        </span>
      )}
    </div>
  );
};
export default AmountInput;
