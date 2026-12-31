import React, { useMemo, useRef, useState } from "react";

import { useToggle } from "react-use";
import { useAccount, useBalance } from "wagmi";

import {
  useReadSDaiPreviewDeposit,
  useReadSDaiPreviewRedeem,
} from "@/generated";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { usePredictRiskFlow } from "@/hooks/predict/usePredictRiskFlow";
import { useCheckTradeExecutorCreated } from "@/hooks/tradeWallet/useCheckTradeExecutorCreated";
import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { useFirstPredictionStatus } from "@/hooks/useFirstPredictionStatus";
import { useTokenBalance } from "@/hooks/useTokenBalance";
import { useTokensBalances } from "@/hooks/useTokenBalances";

import GnosisAction from "@/components/GnosisAction";
import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";
import { PredictAmountSection } from "@/components/Predict/PredictAmountSection";
import PredictSteps from "@/components/Predict/PredictSteps";
import { ScrollFade } from "@/components/ScrollFade";
import { Unread, useAfter, Wait } from "@/components/StateBox";

import { isUndefined } from "@/utils";

import { collateral, DEFAULT_CHAIN } from "@/consts";
import { TokenType } from "@/consts/tokens";

import RiskMarketHeader from "./RiskMarketHeader";
interface IPredictAllPopup {
  isOpen: boolean;
  toggleIsOpen: () => void;
}

export const PredictAllPopup: React.FC<IPredictAllPopup> = ({
  isOpen,
  toggleIsOpen,
}) => {
  const outcomes = useRiskPredictionStore((state) => state.outcomes);

  const [amount, setAmount] = useState<bigint>();
  const [selectedToken, setSelectedToken] = useState<TokenType>(TokenType.sDAI);
  const [isUsingSeerCredits, toggleIsUsingCredits] = useToggle(true);

  const firstPredictionRef = useRef<boolean | null>(null);

  const isXDai = selectedToken === TokenType.xDAI;

  const resetUI = () => {
    setAmount(undefined);
    setSelectedToken(TokenType.sDAI);
  };

  // checking to see if user alrd has trade wallet
  const { address: account } = useAccount();
  const walletCheck = useCheckTradeExecutorCreated(account);
  const checkTradeExecutorResult = walletCheck.data;
  const tradeExecutor = checkTradeExecutorResult?.predictedAddress;

  //  balances
  const userSDai = useTokenBalance({
    address: account,
    token: collateral.address,
  });
  const userSDaiBalanceData = userSDai.data;
  const {
    walletCredits,
    totalCredits: seerCreditsBalance,
    totalCreditsEquivalentXDAI: seerCreditsEquivalentXDAI,
    reads: creditReads,
  } = useCreditsBalance({
    account,
    tradeExecutor,
    isXDai,
  });

  const userXDai = useBalance({
    chainId: DEFAULT_CHAIN.id,
    address: account,
  });
  const userXDaiBalanceData = userXDai.data;

  const walletSDai = useTokenBalance({
    address: tradeExecutor,
    token: collateral.address,
  });
  const walletSDaiBalanceData = walletSDai.data;

  // Balances of this market's outcome tokens. These used to be read through
  // the legacy markets store, which is empty here, so a returning user's
  // position was never seen and re-predicting without new capital was refused.
  const outcomeIds = useMemo(
    () => outcomes.map((outcome) => outcome.outcomeId),
    [outcomes],
  );
  const { data: tokensBalances } = useTokensBalances(tradeExecutor, outcomeIds);

  const { isFirstPrediction, setStoredHasPredicted } =
    useFirstPredictionStatus(tradeExecutor);
  // wallet only holds sDAI, this gives the equivalent amount in xDAI
  // to inform user how much equivalent xDAI they have
  const isConverting =
    !isUndefined(walletSDaiBalanceData) &&
    walletSDaiBalanceData.value > 0 &&
    isXDai;
  const walletInXDai = useReadSDaiPreviewRedeem({
    chainId: DEFAULT_CHAIN.id,
    args: [walletSDaiBalanceData?.value ?? 0n],
    query: {
      enabled: isConverting,
      retry: false,
    },
  });
  const walletXDaiBalance = walletInXDai.data;

  // tells us the resulting sDAI
  const depositRate = useReadSDaiPreviewDeposit({
    chainId: DEFAULT_CHAIN.id,
    args: [amount ?? 0n],
    query: {
      enabled: !isUndefined(amount) && amount > 0,
      retry: false,
    },
  });
  const resultingDeposit = depositRate.data;

  // the total amount of collateral being supplied in sDAI
  // accounts for all sources of collateral including seer credits
  const sDAIDepositAmount = useMemo(() => {
    if (!isXDai) return amount;
    return resultingDeposit;
  }, [resultingDeposit, amount, isXDai]);

  // additional sDAI required to be deposited, accounts for Seer credits (EOA + wallet) if being used
  const toBeAdded = useMemo(() => {
    if (isUndefined(sDAIDepositAmount)) return 0n;
    // account for wallet balance
    const sDAIDepositWalletBalanceOffset =
      sDAIDepositAmount > (walletSDaiBalanceData?.value ?? 0n)
        ? sDAIDepositAmount - (walletSDaiBalanceData?.value ?? 0n)
        : 0n;
    // account for Seer Credits (EOA + trade wallet)
    if (isUsingSeerCredits) {
      return sDAIDepositWalletBalanceOffset - seerCreditsBalance > 0
        ? sDAIDepositWalletBalanceOffset - seerCreditsBalance
        : 0n;
    }
    return sDAIDepositWalletBalanceOffset;
  }, [
    sDAIDepositAmount,
    walletSDaiBalanceData,
    seerCreditsBalance,
    isUsingSeerCredits,
  ]);

  const creditsToSwap = useMemo(() => {
    if (!isUsingSeerCredits) return 0n;
    return (sDAIDepositAmount ?? 0n) > seerCreditsBalance
      ? seerCreditsBalance
      : (sDAIDepositAmount ?? 0n);
  }, [isUsingSeerCredits, sDAIDepositAmount, seerCreditsBalance]);

  // offset deposit by wallet credits, only deposit from eoa
  const toBeAddedSeerCredits = useMemo(() => {
    if (!isUsingSeerCredits) return 0n;
    return creditsToSwap > walletCredits ? creditsToSwap - walletCredits : 0n;
  }, [isUsingSeerCredits, creditsToSwap, walletCredits]);

  // For display, distinguish credits from wallet vs EOA
  const creditsFromWallet =
    creditsToSwap > walletCredits ? walletCredits : creditsToSwap;
  const creditsFromEOA = toBeAddedSeerCredits;

  // when using xDAI input, we need to convert the additional sDAI amount required,
  // back to xDAI to take what's necessary
  const toBeAddedRate = useReadSDaiPreviewRedeem({
    chainId: DEFAULT_CHAIN.id,
    args: [toBeAdded],
    query: {
      enabled: !isUndefined(toBeAdded) && toBeAdded > 0 && isXDai,
      retry: false,
    },
  });
  const toBeAddedXDai = toBeAddedRate.data;

  // can be either xDAI or sDAI (includes credits from both EOA and trade wallet)
  const availableBalance = useMemo(() => {
    const seerCreditBalanceEquivalent = isXDai
      ? (seerCreditsEquivalentXDAI ?? 0n)
      : seerCreditsBalance;
    return !isXDai
      ? (userSDaiBalanceData?.value ?? 0n) +
          (walletSDaiBalanceData?.value ?? 0n) +
          (isUsingSeerCredits ? seerCreditBalanceEquivalent : 0n)
      : (userXDaiBalanceData?.value ?? 0n) +
          (walletXDaiBalance ?? 0n) +
          (isUsingSeerCredits ? seerCreditBalanceEquivalent : 0n);
  }, [
    isXDai,
    userSDaiBalanceData,
    walletSDaiBalanceData,
    userXDaiBalanceData,
    walletXDaiBalance,
    seerCreditsBalance,
    isUsingSeerCredits,
    seerCreditsEquivalentXDAI,
  ]);

  // Whatever is not read counts as 0 in the sum above. Until all of it is there, the sum is not "your balance".
  const reads = [
    walletCheck,
    isXDai ? userXDai : userSDai,
    ...(tradeExecutor ? [walletSDai] : []),
    ...(isConverting ? [walletInXDai] : []),
    ...(isUsingSeerCredits ? creditReads : []),
  ];
  const isBalanceUnread = reads.some(({ isError }) => isError);
  const isBalancePending = reads.some(({ isPending }) => isPending);
  const isBalanceSlow = useAfter(8000, isBalancePending);
  // What an amount in xDAI is in sDAI, and the part to add back in xDAI. Read again for every amount.
  const hasAmount = !isUndefined(amount) && amount > 0n;
  const rateReads = [
    ...(isXDai && hasAmount ? [depositRate] : []),
    ...(isXDai && toBeAdded > 0n ? [toBeAddedRate] : []),
  ];
  const isRateUnread = rateReads.some(({ isError }) => isError);
  const isRatePending = rateReads.some(({ isPending }) => isPending);
  const isRateSlow = useAfter(8000, isRatePending) && isRatePending;
  const isBalanceKnown = !isBalanceUnread && !isBalancePending;
  // Whatever is not read counts as 0 in what is asked of the account: too much without the Trade Wallet's
  // balance, a deposit of 0 without the rate
  const isAmountKnown = isBalanceKnown && !isRateUnread && !isRatePending;
  const [isReadingAgain, setIsReadingAgain] = useState(false);
  const readAgain = async () => {
    setIsReadingAgain(true);
    await Promise.all(
      [...reads, ...rateReads]
        .filter(({ isError }) => isError)
        .map(({ refetch }) => refetch()),
    );
    setIsReadingAgain(false);
  };

  const {
    handlePredict,
    finish,
    createdTradeWallet,
    isPredictionSuccessful,
    isSending,
    stop,
    frozenToBeAdded,
    frozenToBeAddedSeerCredits,
    ...progress
  } = usePredictRiskFlow({
    account,
    tradeExecutor,
    checkTradeExecutorResult,
    isXDai,
    sDAIDepositAmount,
    toBeAdded,
    toBeAddedXDai,
    toBeAddedSeerCredits,
    creditsToSwap,
    walletOutcomeBalances: tokensBalances,
    onDone: () => {
      toggleIsOpen();
      resetUI();

      // if it was the first prediction from user
      if (firstPredictionRef.current) {
        setStoredHasPredicted(true);
      }
    },
  });

  const disabled =
    isSending ||
    // without it there is no telling where to deposit: a press did nothing
    isUndefined(checkTradeExecutorResult) ||
    (!isUndefined(amount) && amount > availableBalance) ||
    // Without an amount nothing is added, so nothing has to wait
    (hasAmount && !isAmountKnown);

  return (
    // Not dismissible while sending: a click on the scrim used to close it mid-transaction
    <KitDialog
      isOpen={isOpen}
      onClose={
        // After a prediction closing is "Done"; before it, "Cancel"
        isPredictionSuccessful
          ? finish
          : () => {
              toggleIsOpen();
              resetUI();
            }
      }
      title="Predict"
      wide
      dismissible={!isSending}
      className="rl-predict-dialog"
    >
      <div className="flex flex-col items-center">
        <RiskMarketHeader />
        <ScrollFade className="min-h-32 w-full">
          <PredictAmountSection
            {...{
              amount,
              setAmount,
              selectedToken,
              setSelectedToken,
              availableBalance,
              isSending,
              toBeAdded,
              unreadBalance:
                isBalanceUnread || isRateUnread ? (
                  <Unread onRetry={readAgain} isRetrying={isReadingAgain}>
                    {isBalanceUnread
                      ? "Could not read your balance."
                      : "Could not read the xDAI rate."}
                  </Unread>
                ) : isBalancePending ? (
                  <Wait>
                    {isBalanceSlow
                      ? "Still reading your balance. Reload the page if this stays."
                      : "Reading your balance…"}
                  </Wait>
                ) : isRateSlow ? (
                  <Wait>
                    Still reading the xDAI rate. Reload the page if this stays.
                  </Wait>
                ) : undefined,
              isRatePending,
              isAmountKnown,
              toggleIsUsingCredits,
              isUsingSeerCredits,
              seerCreditsBalance,
              seerCreditsEquivalentXDAI,
              creditsFromWallet,
              creditsFromEOA,
              sDAIDepositAmount,
              isFirstPrediction,
            }}
            isWalletCreated={checkTradeExecutorResult?.isCreated ?? false}
          />
          <PredictSteps
            {...{
              tradeExecutor: tradeExecutor ?? createdTradeWallet,
              toBeAdded: frozenToBeAdded ?? toBeAdded,
              isToBeAddedKnown: isBalanceKnown || !isUndefined(frozenToBeAdded),
              toBeAddedSeerCredits:
                frozenToBeAddedSeerCredits ?? toBeAddedSeerCredits,
              ...progress,
              isPredictionSuccessful,
              isSending,
              stop,
            }}
          />
        </ScrollFade>

        <DialogActions className="is-sticky">
          {isPredictionSuccessful ? (
            // The prediction is in; the popup only stays open so what it
            // moved can be read. Offering "Predict" again here would send
            // a second trade.
            <KitButton onClick={finish}>Done</KitButton>
          ) : (
            <>
              <KitButton
                variant="secondary"
                onClick={() => {
                  toggleIsOpen();
                  resetUI();
                }}
                disabled={isSending}
              >
                Cancel
              </KitButton>
              <GnosisAction busy={isSending}>
                <KitButton
                  onClick={() => {
                    firstPredictionRef.current = isFirstPrediction;
                    handlePredict();
                  }}
                  disabled={disabled}
                  loading={isSending}
                >
                  {stop?.kind === "stopped" || stop?.kind === "failed"
                    ? "Try again"
                    : "Predict"}
                </KitButton>
              </GnosisAction>
            </>
          )}
        </DialogActions>
      </div>
    </KitDialog>
  );
};
