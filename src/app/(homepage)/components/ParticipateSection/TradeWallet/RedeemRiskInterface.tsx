import React, { useMemo, useState } from "react";

import { Address, formatUnits } from "viem";
import { useAccount } from "wagmi";

import { useRedeemRiskToTradeExecutor } from "@/hooks/tradeWallet/useRedeemRiskToTradeExecutor";
import { useMarketData } from "@/hooks/useMarketData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";
import { useTokensBalances } from "@/hooks/useTokenBalances";

import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import { StateBox, Wait } from "@/components/StateBox";
import { againLabel, TxDone, TxStatus } from "@/components/TxStatus";

import { formatValue, isUndefined } from "@/utils";
import { netMoves } from "@/utils/txMoves";

import { collateral } from "@/consts";

interface RedeemRiskInterfaceProps {
  isOpen: boolean;
  toggleIsOpen: () => void;
  tradeExecutor: Address;
}

export const RedeemRiskInterface: React.FC<RedeemRiskInterfaceProps> = ({
  tradeExecutor,
  isOpen,
  toggleIsOpen,
}) => {
  const { address: account } = useAccount();
  const market = useMarketData();
  const wrappedTokens = market.data?.marketData?.wrappedTokens;

  const {
    isResolved,
    payoutFractions,
    winningOutcomes,
    isLoading: isLoadingResolution,
    refetch: readResolution,
  } = useRiskMarketResolution();

  const {
    data: balances,
    isLoading: balancesLoading,
    refetch: readBalances,
  } = useTokensBalances(tradeExecutor, wrappedTokens);
  const [isReadingAgain, setIsReadingAgain] = useState(false);
  const readAgain = async () => {
    setIsReadingAgain(true);
    await Promise.all([market.refetch(), readResolution(), readBalances()]);
    setIsReadingAgain(false);
  };

  // redeem only the winning outcome tokens held: losers pay out 0, so there
  // is no point spending an extra approval + gas to burn them
  const positionsToRedeem = useMemo(() => {
    if (
      isUndefined(wrappedTokens) ||
      isUndefined(balances) ||
      isUndefined(payoutFractions)
    )
      return undefined;
    return wrappedTokens
      .map((token, index) => ({
        token,
        index,
        balance: balances[index] ?? 0n,
      }))
      .filter(
        ({ balance, index }) =>
          balance > 0n && (payoutFractions[index] ?? 0) > 0,
      );
  }, [wrappedTokens, balances, payoutFractions]);

  const isReading = isLoadingResolution || balancesLoading;
  // A read that failed must not pass for "nothing": useTokensBalances answers it with an empty list
  const isUnread =
    !isReading &&
    (isUndefined(wrappedTokens) ||
      isUndefined(winningOutcomes) ||
      balances?.length !== wrappedTokens.length);
  const isCheckingStatus =
    isReading || isUnread || isUndefined(positionsToRedeem);

  const isRedeemable =
    !isCheckingStatus && isResolved && positionsToRedeem.length > 0;

  // value of the held tokens based on the reported payouts (in sDAI)
  const totalValue = useMemo(() => {
    if (isUndefined(positionsToRedeem) || isUndefined(payoutFractions)) return;
    const total = positionsToRedeem.reduce(
      (acc, { balance, index }) =>
        acc +
        parseFloat(formatUnits(balance, 18)) * (payoutFractions[index] ?? 0),
      0,
    );
    if (total === 0) return "0.00";
    return total < 0.01 ? "<0.01" : total.toFixed(2);
  }, [positionsToRedeem, payoutFractions]);

  const redeemRiskFromTradeExecutor = useRedeemRiskToTradeExecutor();

  const handleRedeem = () => {
    if (!account || isUndefined(positionsToRedeem)) return;

    redeemRiskFromTradeExecutor.mutate({
      account,
      tradeExecutor,
      tokens: positionsToRedeem.map(({ token }) => token),
      outcomeIndexes: positionsToRedeem.map(({ index }) => BigInt(index)),
      amounts: positionsToRedeem.map(({ balance }) => balance),
    });
  };

  const status = () => {
    if (isUnread)
      return (
        <StateBox
          kind="failed"
          title="Could not read what you can redeem"
          actions={
            <KitButton small loading={isReadingAgain} onClick={readAgain}>
              Try again
            </KitButton>
          }
        >
          Your tokens are safe in your Trade Wallet. This page could not reach
          the network to count them.
        </StateBox>
      );
    if (isCheckingStatus) return <Wait>Reading what you can redeem…</Wait>;
    if (!isResolved)
      return (
        <p>
          The market has no result yet. You can redeem your tokens once it has.
        </p>
      );
    if (!isRedeemable)
      return (
        <p>There is nothing to redeem: you hold no tokens that pay out.</p>
      );
    return (
      <p>
        You can redeem your outcome tokens for up to {totalValue ?? "0.00"}{" "}
        sDAI.
      </p>
    );
  };

  const { data: sent, variables: order } = redeemRiskFromTradeExecutor;
  if (sent && order) {
    const moves = netMoves([sent.receipt], tradeExecutor);
    const given = order.amounts.reduce((sum, amount) => sum + amount, 0n);
    return (
      <KitDialog isOpen={isOpen} onClose={toggleIsOpen} title="Redeem tokens">
        <TxDone
          title="Redeemed"
          rows={[
            {
              label: "You gave",
              value: `${formatValue(given)} outcome tokens`,
            },
            {
              label: "Added to your Trade Wallet",
              value: `${formatValue(moves.get(collateral.address.toLowerCase()) ?? 0n)} sDAI`,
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
      title="Redeem tokens"
      dismissible={!redeemRiskFromTradeExecutor.isPending}
    >
      {redeemRiskFromTradeExecutor.isPending ? null : status()}
      <TxStatus
        busy={redeemRiskFromTradeExecutor.isPending}
        error={redeemRiskFromTradeExecutor.error}
        money="in your Trade Wallet"
      />
      <DialogActions>
        <GnosisAction
          busy={redeemRiskFromTradeExecutor.isPending}
          error={redeemRiskFromTradeExecutor.error}
        >
          <KitButton
            disabled={
              redeemRiskFromTradeExecutor.isPending ||
              isCheckingStatus ||
              !isRedeemable
            }
            loading={redeemRiskFromTradeExecutor.isPending}
            onClick={handleRedeem}
          >
            {againLabel("Redeem", redeemRiskFromTradeExecutor.error)}
          </KitButton>
        </GnosisAction>
      </DialogActions>
    </KitDialog>
  );
};
