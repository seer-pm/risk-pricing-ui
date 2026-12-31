import { Button, Card, DropdownSelect } from "@kleros/ui-components-library";
import clsx from "clsx";
import Link from "next/link";
import { useToggle } from "react-use";
import { useAccount } from "wagmi";

import { useTradeWallet } from "@/context/TradeWalletContext";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";
import { useTokenBalance } from "@/hooks/useTokenBalance";

import { KitButton } from "@/components/KitDialog";
import { Skeleton } from "@/components/Skeleton";
import { StateBox, Unread } from "@/components/StateBox";
import WithHelpTooltip from "@/components/WithHelpTooltip";

import ExternalArrow from "@/assets/svg/external-arrow.svg";
import WalletIcon from "@/assets/svg/wallet.svg";

import { formatValue, shortenAddress } from "@/utils";

import { collateral, DEFAULT_CHAIN } from "@/consts";

import { DepositInterface } from "./DepositInterface";
import MergeInterface from "./MergeInterface";
import MintInterface from "./MintInterface";
import ProjectBalances from "./ProjectBalances";
import { RedeemRiskInterface } from "./RedeemRiskInterface";
import TradeWalletSkeleton from "./TradeWalletSkeleton";
import { WithdrawInterface } from "./WithdrawInterface";

export const TradeWallet = () => {
  const [isDepositOpen, toggleIsDepositOpen] = useToggle(false);
  const [isWithdrawOpen, toggleIsWithdrawOpen] = useToggle(false);
  const [isRedeemOpen, toggleIsRedeemOpen] = useToggle(false);
  const [isMintOpen, toggleIsMintOpen] = useToggle(false);
  const [isMergeOpen, toggleIsMergeOpen] = useToggle(false);

  const {
    tradeExecutor,
    isLoadingTradeWallet,
    isTradeWalletUnread,
    isLookingAgain,
    lookAgain,
  } = useTradeWallet();
  const { address: account } = useAccount();

  const balance = useTokenBalance({
    address: tradeExecutor,
    token: collateral.address,
  });

  const { isResolved } = useRiskMarketResolution();

  return (
    <>
      {isLoadingTradeWallet ? <TradeWalletSkeleton /> : null}
      {account && !tradeExecutor && isTradeWalletUnread ? (
        <StateBox
          kind="failed"
          title="Could not look up your Trade Wallet"
          actions={
            <KitButton small loading={isLookingAgain} onClick={lookAgain}>
              Try again
            </KitButton>
          }
        >
          This page could not reach Gnosis, so it can&apos;t tell if you have
          one. Money in a Trade Wallet stays where it is.
        </StateBox>
      ) : null}
      {account && tradeExecutor && (
        <Card
          round
          className={clsx(
            "border-gradient-purple-blue h-auto w-full rounded-xl border-none px-4 py-6 md:px-8",
            "flex flex-col gap-4",
          )}
        >
          <div className="flex flex-col max-md:gap-4 md:flex-row md:items-center md:justify-between">
            {/* Left side: title + buttons */}
            <div className="flex flex-1 flex-col gap-4">
              <div className="flex flex-col items-start gap-1.5">
                <div className="flex items-center gap-2">
                  <WalletIcon className="" />
                  <WithHelpTooltip tooltipMsg="Your trade wallet holds the money you predict with. With it you can send many predictions in one go.">
                    <h3 className="text-klerosUIComponentsPrimaryText text-base font-semibold">
                      Trade Wallet
                    </h3>
                  </WithHelpTooltip>
                </div>

                <Link
                  href={`${DEFAULT_CHAIN.blockExplorers.default.url}/address/${tradeExecutor}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={clsx(
                    "text-klerosUIComponentsSecondaryText hover:text-klerosUIComponentsPrimaryBlue text-sm",
                    "inline-flex items-center break-all hover:opacity-80",
                  )}
                >
                  {shortenAddress(tradeExecutor)}
                  <ExternalArrow className="[&_path]:fill-klerosUIComponentsPrimaryBlue ml-2 inline size-4" />
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  small
                  text="Deposit"
                  onPress={toggleIsDepositOpen}
                />

                <Button
                  variant="secondary"
                  small
                  text="Withdraw"
                  onPress={toggleIsWithdrawOpen}
                />

                {isResolved ? (
                  <Button
                    onPress={toggleIsRedeemOpen}
                    variant="secondary"
                    small
                    text="Redeem outcome tokens"
                  />
                ) : null}
                <DropdownSelect
                  simpleButton
                  placeholder="Advanced Options"
                  smallButton
                  selectedKey={0}
                  className="focus:shadow-none!"
                  items={[
                    { id: 1, text: "Mint", itemValue: 1 },
                    { id: 2, text: "Merge", itemValue: 2 },
                  ]}
                  callback={(selected) => {
                    switch (selected.id) {
                      case 1:
                        toggleIsMintOpen();
                        break;
                      case 2:
                      default:
                        toggleIsMergeOpen();
                        break;
                    }
                  }}
                />
              </div>
            </div>

            {/* Right side: balance */}
            <div
              className={clsx(
                "flex h-full flex-col items-start p-6 max-md:pl-0",
                "border-klerosUIComponentsStroke border-t md:border-t-0 md:border-l",
              )}
            >
              {/* A label and its value, not two nested heading levels - the
                  value used to be an h4 twice the size of its own h3. */}
              <p className="text-klerosUIComponentsSecondaryText text-sm font-medium">
                sDAI Balance
              </p>
              {balance.data ? (
                <p className="text-klerosUIComponentsPrimaryText text-2xl font-semibold">
                  {formatValue(balance.data.value)}
                </p>
              ) : balance.isError ? (
                <p className="my-1 text-sm">
                  <Unread
                    onRetry={balance.refetch}
                    isRetrying={balance.isFetching}
                  >
                    Could not read it.
                  </Unread>
                </p>
              ) : (
                <Skeleton className="my-1 h-6 w-24" />
              )}
            </div>
          </div>
          <ProjectBalances />
        </Card>
      )}
      {isDepositOpen ? (
        <DepositInterface
          {...{
            isOpen: isDepositOpen,
            toggleIsOpen: toggleIsDepositOpen,
            // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
            tradeExecutor: tradeExecutor!,
          }}
        />
      ) : null}
      {isWithdrawOpen ? (
        <WithdrawInterface
          {...{
            isOpen: isWithdrawOpen,
            toggleIsOpen: toggleIsWithdrawOpen,
            // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
            tradeExecutor: tradeExecutor!,
          }}
        />
      ) : null}
      {isRedeemOpen ? (
        <RedeemRiskInterface
          {...{
            isOpen: isRedeemOpen,
            toggleIsOpen: toggleIsRedeemOpen,
            // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
            tradeExecutor: tradeExecutor!,
          }}
        />
      ) : null}
      {isMintOpen ? (
        <MintInterface
          {...{
            isOpen: isMintOpen,
            toggleIsOpen: toggleIsMintOpen,
            // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
            tradeExecutor: tradeExecutor!,
          }}
        />
      ) : null}
      {isMergeOpen ? (
        <MergeInterface
          {...{
            isOpen: isMergeOpen,
            toggleIsOpen: toggleIsMergeOpen,
            // eslint-disable-next-line @typescript-eslint/no-non-null-asserted-optional-chain
            tradeExecutor: tradeExecutor!,
          }}
        />
      ) : null}
    </>
  );
};
