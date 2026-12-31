import { useEffect, useMemo, useRef } from "react";

import { useQueryClient } from "@tanstack/react-query";
import { Address } from "viem";

import { foresightCreditsAddress } from "@/generated";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { useCreateTradeExecutor } from "@/hooks/tradeWallet/useCreateTradeExecutor";
import { useDepositToTradeExecutor } from "@/hooks/tradeWallet/useDepositToTradeExecutor";
import { fetchTokenBalance } from "@/hooks/useTokenBalance";
import { fetchTokensBalances } from "@/hooks/useTokenBalances";

import { formatPd, formatValue, isUndefined } from "@/utils";
import { formatError } from "@/utils/formatError";
import {
  GetQuotesResult,
  getSDaiToWXdaiData,
  PartialLeg,
  SkippedLeg,
} from "@/utils/getQuotes";
import { getRiskQuotes } from "@/utils/getRiskQuotes";
import {
  fetchRiskPool,
  processRiskMarket,
  RiskPool,
} from "@/utils/processRiskMarket";
import { riskTargets } from "@/utils/riskTargets";
import { turnedMessage } from "@/utils/tradeDirection";
import { noMoneyMoved, NOTHING_DONE, predictionStop } from "@/utils/tradeStops";
import { netMoves } from "@/utils/txMoves";
import { txOutcome } from "@/utils/txProblem";
import { AccountChangedError, WalletStopError } from "@/utils/walletGuard";

import { collateral } from "@/consts";

import { useTradeExecutorPredictRiskOutcomes } from "../tradeWallet/useTradeExecutorPredictRiskOutcomes";
import { markTraded, showLiveNumbers } from "../useBoardSnapshot";
import { solveProbsAsync } from "../useImpliedProbs";

import { usePredictState } from "./usePredictState";

interface CheckTradeExecutorResult {
  predictedAddress?: Address;
  isCreated: boolean;
}

interface UsePredictAllFlowArgs {
  account?: Address;
  tradeExecutor?: Address;
  checkTradeExecutorResult?: CheckTradeExecutorResult;
  isXDai: boolean;

  sDAIDepositAmount?: bigint;
  toBeAdded: bigint;
  toBeAddedXDai?: bigint;
  /** Amount of credits to deposit from EOA (skip if 0, credits already in wallet) */
  toBeAddedSeerCredits?: bigint;
  /** Total credits to swap (EOA + wallet) - used for credit<>sDAI quote */
  creditsToSwap?: bigint;

  /** Outcome token balances of the trade wallet, "Invalid" included. */
  walletOutcomeBalances?: bigint[];

  onDone: () => void; // called after success + reset
}

/** Whose Trade Wallet it is, once the wallet is on another account */
const ownerOf = (e: unknown) =>
  e instanceof AccountChangedError ? e.owner : undefined;

/** "12.00 AAVE, 3.00 MKR and 5 more", the largest first */
const tokenList = (tokens: { name: string; amount: bigint }[]) => {
  const sorted = [...tokens].sort((a, b) => (b.amount > a.amount ? 1 : -1));
  const named = sorted
    .slice(0, 2)
    .map(({ name, amount }) => `${formatValue(amount)} ${name}`)
    .join(", ");
  return sorted.length > 2 ? `${named} and ${sorted.length - 2} more` : named;
};

/** The live pools disagree with the page about which way a trade goes */
class MarketMovedError extends Error {}

const skippedNote = ({ symbol, reason }: SkippedLeg) => {
  switch (reason) {
    case "no-liquidity":
      return `${symbol}: not traded - the pool has no liquidity left in that direction.`;
    case "no-route":
      return `${symbol}: not traded - no route available.`;
    case "below-minimum":
      return `${symbol}: not traded - too small with the collateral available.`;
    default:
      return `${symbol}: not traded - the market is already at your prediction (or within the pool fee of it).`;
  }
};

const partialNote = ({ symbol, reason }: PartialLeg) =>
  reason === "pool-liquidity"
    ? `${symbol}: only partly moved - the pool's liquidity ends before your prediction.`
    : `${symbol}: only partly moved - not enough collateral or tokens to go all the way.`;

export function usePredictRiskFlow({
  account,
  tradeExecutor,
  checkTradeExecutorResult,
  isXDai,
  sDAIDepositAmount,
  toBeAdded,
  toBeAddedXDai,
  toBeAddedSeerCredits,
  creditsToSwap,
  walletOutcomeBalances,
  onDone,
}: UsePredictAllFlowArgs) {
  const queryClient = useQueryClient();
  const { state, setFlag, reset } = usePredictState();
  // synchronous in-flight guard. `isSending` disables the button, but it is
  // reducer state: it lags the click, and it is lost if the modal remounts.
  // A second prediction started while the first is in flight gets quoted
  // against pool state the first one is about to invalidate, so its buy leg
  // reverts on slippage after the whole batch has already executed.
  const isSubmittingRef = useRef(false);
  // what the attempt under way has already done on chain, for the message if it stops
  const attemptRef = useRef(NOTHING_DONE);
  // another account has another Trade Wallet
  useEffect(() => {
    if (!isSubmittingRef.current) setFlag("createdTradeWallet", undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  const predictions = useRiskPredictionStore((state) => state.riskPredictions);
  const predictedFrom = useRiskPredictionStore((state) => state.predictedFrom);
  const forgetPredictedFrom = useRiskPredictionStore(
    (state) => state.forgetPredictedFrom,
  );
  const outcomes = useRiskPredictionStore((state) => state.outcomes);
  const createTradeExecutor = useCreateTradeExecutor();
  const depositToTradeExecutor = useDepositToTradeExecutor(() => {});
  const tradeExecutorPredictAll = useTradeExecutorPredictRiskOutcomes();

  const hasDepositCollateral = useMemo(() => {
    return (sDAIDepositAmount ?? 0n) + (toBeAddedSeerCredits ?? 0n) > 0n;
  }, [sDAIDepositAmount, toBeAddedSeerCredits]);

  // An existing position is collateral in its own right: selling part of it
  // funds the rest of the prediction, which is how a view is changed without
  // adding capital.
  const hasPosition = useMemo(() => {
    return (
      checkTradeExecutorResult?.isCreated &&
      walletOutcomeBalances?.some((v) => v > 0n)
    );
  }, [checkTradeExecutorResult?.isCreated, walletOutcomeBalances]);

  // assets + "No To All". "Invalid" is never traded.
  const tradedOutcomes = useMemo(() => outcomes.slice(0, -1), [outcomes]);

  const loadPools = () =>
    Promise.all(
      tradedOutcomes.map((outcome) =>
        fetchRiskPool({
          underlying: outcome.collateral,
          outcome: outcome.outcomeId,
          // the name the user sees on the card, for error and note text
          symbol: outcome.outcome,
        }),
      ),
    );

  /**
   * Target price per traded outcome, from the live pools (utils/riskTargets).
   * Throws MarketMovedError when a trade would go the other way than the page
   * said, after putting the live numbers on the page: the next press is then
   * measured against what the user can see.
   */
  const buildTargets = async (pools: RiskPool[]) => {
    const result = await riskTargets({
      assets: tradedOutcomes.slice(0, -1),
      noToAllName: tradedOutcomes[tradedOutcomes.length - 1].outcome,
      pools: pools.map(({ currentPrice, poolInfo }) => ({
        price: currentPrice,
        // the subgraph reports the fee in hundredths of a bip
        fee: poolInfo.fee / 1e6,
      })),
      predictions,
      predictedFrom,
      solve: solveProbsAsync,
    });
    if (result.kind === "targets") return result;
    showLiveNumbers(queryClient, result.live);
    forgetPredictedFrom();
    throw new MarketMovedError(
      turnedMessage(result.turned, (probability) =>
        formatPd(probability * 100),
      ),
    );
  };

  const finish = () => {
    onDone();
    reset();
    queryClient.refetchQueries({ queryKey: ["useTicksData"] });
    // the page's market estimate is what the next prediction is compared
    // against, and this trade has just moved it
    queryClient.refetchQueries({ queryKey: ["useMarketData"] });
  };

  const handlePredict = async () => {
    if (isUndefined(account) || isUndefined(checkTradeExecutorResult)) return;
    if (isSubmittingRef.current) return;

    const snapshot = {
      sDAIDeposit: sDAIDepositAmount ?? 0n,
      toBeAdded,
      toBeAddedXDai,
      toBeAddedSeerCredits,
      creditsToSwap: creditsToSwap ?? 0n,
    };
    setFlag("frozenToBeAdded", toBeAdded);
    setFlag("frozenToBeAddedSeerCredits", toBeAddedSeerCredits);

    if (tradedOutcomes.length < 2) {
      setFlag("stop", {
        kind: "needs",
        title: "The prices are not there yet",
        text: "This page is still reading them. Wait a moment and try again.",
      });
      return;
    }

    if (!hasDepositCollateral && !hasPosition) {
      setFlag("stop", {
        kind: "needs",
        title: "Enter an amount to predict with",
        text: "sDAI already in your Trade Wallet is used before anything is taken from your wallet.",
      });
      return;
    }

    setFlag("stop", undefined);
    setFlag("tradeNotes", undefined);
    setFlag("isSending", true);
    isSubmittingRef.current = true;
    attemptRef.current = { ...NOTHING_DONE };

    let createdWallet: Address | undefined;
    try {
      // Read the pools before anything goes on chain. If the market data is
      // unreachable the prediction cannot be priced, and finding that out
      // after the wallet was created and funded left the user's money moved
      // for nothing.
      setFlag("isCheckingMarkets", true);
      await buildTargets(await loadPools());
      setFlag("isCheckingMarkets", false);

      let tradeWallet = tradeExecutor;

      // create wallet if needed
      if (!checkTradeExecutorResult.isCreated) {
        setFlag("isCreatingWallet", true);

        const created = await createTradeExecutor.mutateAsync({ account });
        tradeWallet = created.predictedAddress;
        attemptRef.current.created = created.isNew;
        createdWallet = tradeWallet;

        if (isUndefined(tradeWallet)) {
          throw new Error("Failed to create wallet!");
        }

        setFlag("isCreatingWallet", false);
        setFlag("createdTradeWallet", tradeWallet);
      } else {
        if (!tradeWallet) {
          tradeWallet = checkTradeExecutorResult.predictedAddress;
        }
        if (!tradeWallet) {
          throw new Error(
            "Your trade wallet could not be found. Reload the page and try again.",
          );
        }
        setFlag("createdTradeWallet", tradeWallet);
      }

      // deposit SeerCredits if needed
      if (
        !isUndefined(snapshot.toBeAddedSeerCredits) &&
        snapshot.toBeAddedSeerCredits > 0n
      ) {
        setFlag("isAddingSeerCredits", true);

        await depositToTradeExecutor.mutateAsync({
          account,
          token: foresightCreditsAddress,
          amount: snapshot.toBeAddedSeerCredits,
          tradeExecutor: tradeWallet,
          isXDai: false,
        });

        attemptRef.current.deposited = true;
        setFlag("isAddingSeerCredits", false);
        setFlag("isSeerCreditsAdded", true);
      }

      // deposit sDAI/xDAI if needed
      if (snapshot.toBeAdded > 0n) {
        setFlag("isAddingCollateral", true);

        await depositToTradeExecutor.mutateAsync({
          account,
          token: collateral.address,
          amount: isXDai ? (snapshot.toBeAddedXDai ?? 0n) : snapshot.toBeAdded,
          tradeExecutor: tradeWallet,
          isXDai,
        });

        attemptRef.current.deposited = true;
        setFlag("isAddingCollateral", false);
        setFlag("isCollateralAdded", true);
      }

      setFlag("isProcessingMarkets", true);

      // Foresight Credits are swapped and split inside the batch; what they
      // mint arrives as complete sets rather than as sDAI.
      const sDaiToWXDaiData = await getSDaiToWXdaiData(
        tradeWallet,
        snapshot.creditsToSwap,
      );
      const preMinted = sDaiToWXDaiData?.minSDaiReceived ?? 0n;

      // The sDAI this prediction may spend: the amount entered, less the part
      // covered by credits, and never more than the wallet really holds - an
      // xDAI deposit converts at a rate that can differ from the preview by a
      // few wei, and a transfer that asks for more than the balance reverts.
      const walletSDai = (
        await fetchTokenBalance(tradeWallet, collateral.address)
      ).value;
      const sDaiWanted =
        snapshot.sDAIDeposit > snapshot.creditsToSwap
          ? snapshot.sDAIDeposit - snapshot.creditsToSwap
          : 0n;
      const budget = sDaiWanted < walletSDai ? sDaiWanted : walletSDai;

      const [pools, balances] = await Promise.all([
        loadPools(),
        fetchTokensBalances(
          tradeWallet,
          outcomes.map((outcome) => outcome.outcomeId),
        ),
      ]);
      // fetchTokensBalances answers a failed read with []
      if (balances.length !== outcomes.length) {
        throw new Error(
          "Could not read your Trade Wallet balances. Nothing was traded, please try again.",
        );
      }

      const { targets, isMoved } = await buildTargets(pools);

      // process outcome predictions
      const processedPredictions = tradedOutcomes.map((outcome, index) =>
        processRiskMarket({
          pool: pools[index],
          underlying: outcome.collateral,
          outcome: outcome.outcomeId,
          targetPrice: targets[index] ?? 0,
          balance: balances[index],
          // the name the user sees on the card, for error and note text
          symbol: outcome.outcome,
          // "No To All" is the last leg, and moves with any asset
          isUserPrediction: isMoved[index] ?? isMoved.some(Boolean),
        }),
      );
      setFlag("isProcessingMarkets", false);

      // get quotes
      setFlag("isLoadingQuotes", true);
      let quoteResult: GetQuotesResult;
      try {
        quoteResult = await getRiskQuotes({
          account: tradeWallet,
          processedOutcomePredictions: processedPredictions,
          budget,
          preMinted,
          invalidBalance: balances[balances.length - 1],
        });
      } finally {
        setFlag("isLoadingQuotes", false);
      }

      // Tell the user about the legs they asked for that will not land where
      // they put them. Restricted to assets they moved: every prediction also
      // nudges the other 30-odd outcomes by a hair, and listing those is what
      // made an earlier version of this notice unreadable.
      const movedSymbols = new Set(
        tradedOutcomes
          .slice(0, -1)
          .filter((_, index) => isMoved[index])
          .map((outcome) => outcome.outcome),
      );
      const noToAllSymbol = tradedOutcomes[tradedOutcomes.length - 1].outcome;
      const skipped = quoteResult.skipped ?? [];
      const partial = quoteResult.partial ?? [];
      const notes = [
        ...skipped
          .filter(
            (leg) =>
              movedSymbols.has(leg.symbol) ||
              (leg.symbol === noToAllSymbol && leg.reason === "no-liquidity"),
          )
          .map(skippedNote),
        ...partial
          .filter(
            (leg) =>
              movedSymbols.has(leg.symbol) || leg.symbol === noToAllSymbol,
          )
          .map(partialNote),
      ];

      const { sellQuotes, buyQuotes } = quoteResult.quotes;
      if (sellQuotes.length + buyQuotes.length === 0) {
        const unfunded =
          budget + preMinted === 0n &&
          skipped.some(
            (leg) => leg.side === "buy" && leg.reason === "below-minimum",
          );
        throw new Error(
          unfunded
            ? "This prediction needs collateral to buy with. Enter an amount - sDAI already in your Trade Wallet is used before anything is taken from your wallet."
            : ["Nothing to trade.", ...notes].join("\n"),
        );
      }

      const unspent = quoteResult.unspent ?? 0n;
      if (budget > 0n && unspent * 10n >= budget) {
        notes.push(
          `${formatValue(unspent)} sDAI was not needed and stays in your Trade Wallet.`,
        );
      }

      // execute trade
      const landed = await tradeExecutorPredictAll.mutateAsync({
        account,
        quoteResult,
        tradeExecutor: tradeWallet,
        seerCreditsSwapQuote: sDaiToWXDaiData?.quote,
        onProgress: (current, total) => {
          // the ones before it are final, even if this one is turned down
          if (current > 1) {
            attemptRef.current.traded = true;
            markTraded();
          }
          setFlag("chunk", { current, total });
        },
      });
      // Every number on the page is from before this trade until a newer board
      // arrives: the page says so and keeps asking
      markTraded();
      forgetPredictedFrom();
      setFlag("chunk", undefined);
      const moves = netMoves(
        landed.map(({ receipt }) => receipt),
        tradeWallet,
      );
      const moved = [
        { name: "sDAI", address: collateral.address },
        { name: "Foresight Credits", address: foresightCreditsAddress },
        ...outcomes.map(({ outcome, outcomeId }) => ({
          name: outcome,
          address: outcomeId,
        })),
      ].map(({ name, address }) => ({
        name,
        amount: moves.get(address.toLowerCase()) ?? 0n,
      }));
      const paid = moved
        .filter(({ amount }) => amount < 0n)
        .map(({ name, amount }) => ({ name, amount: -amount }));
      const received = moved.filter(({ amount }) => amount > 0n);
      setFlag("receipt", {
        rows: [
          { label: "You paid", tokens: paid },
          { label: "You received", tokens: received },
        ]
          .filter(({ tokens }) => tokens.length > 0)
          .map(({ label, tokens }) => ({ label, value: tokenList(tokens) })),
        hashes: landed.map(({ hash }) => hash),
      });
      // It stays open until the user has read it: the popup calls finish()
      setFlag("tradeNotes", notes);
      setFlag("isPredictionSuccessful", true);
    } catch (e) {
      const outcome = txOutcome(
        e,
        e instanceof Error ? formatError(e) : undefined,
        noMoneyMoved(attemptRef.current),
      );
      // Every step stops, and the message stays until the user acts
      reset();
      // the step that made it stays done
      if (attemptRef.current.created && !ownerOf(e))
        setFlag("createdTradeWallet", createdWallet);
      setFlag(
        "stop",
        predictionStop(
          e instanceof WalletStopError
            ? { kind: "stopped", title: "Nothing was sent", text: e.message }
            : outcome,
          attemptRef.current,
          ownerOf(e),
        ),
      );
    } finally {
      setFlag("isSending", false);
      isSubmittingRef.current = false;
    }
  };

  return {
    handlePredict,
    finish,
    ...state,
    tradeExecutorPredictAll,
  };
}
