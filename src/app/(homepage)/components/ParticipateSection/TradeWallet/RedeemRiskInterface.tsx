import React, { useMemo } from "react";

import { Address, formatUnits } from "viem";
import { useAccount } from "wagmi";

import { useRedeemRiskToTradeExecutor } from "@/hooks/tradeWallet/useRedeemRiskToTradeExecutor";
import { useMarketData } from "@/hooks/useMarketData";
import { useRiskMarketResolution } from "@/hooks/useRiskMarketResolution";
import { useTokensBalances } from "@/hooks/useTokenBalances";

import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import { TxDone, TxStatus } from "@/components/TxStatus";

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
  const { data } = useMarketData();
  const wrappedTokens = data?.marketData?.wrappedTokens;

  const {
    isResolved,
    payoutFractions,
    isLoading: isLoadingResolution,
  } = useRiskMarketResolution();

  const { data: balances, isLoading: balancesLoading } = useTokensBalances(
    tradeExecutor,
    wrappedTokens,
  );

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

  const isCheckingStatus =
    isLoadingResolution || balancesLoading || isUndefined(positionsToRedeem);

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

  const statusMessage = isCheckingStatus
    ? "Checking redemptions..."
    : !isResolved
      ? "The market is not resolved yet."
      : isRedeemable
        ? `You can redeem your outcome tokens for up to ${totalValue ?? "0.00"} sDAI.`
        : "Nothing to redeem.";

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
      <p>{statusMessage}</p>
      <TxStatus
        busy={redeemRiskFromTradeExecutor.isPending}
        error={redeemRiskFromTradeExecutor.error}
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
            Redeem
          </KitButton>
        </GnosisAction>
      </DialogActions>
    </KitDialog>
  );
};
