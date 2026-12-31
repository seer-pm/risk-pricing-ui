import React from "react";

import { Address } from "viem";

import type { PredictState } from "@/hooks/predict/usePredictState";

import { formatValue, shortenAddress } from "@/utils";

import { StateBox, StepList, useAfter } from "../StateBox";
import { TxLink, TxProgress, TxReceipt } from "../TxStatus";

type Progress = Pick<
  PredictState,
  | "isCheckingMarkets"
  | "isCreatingWallet"
  | "isAddingSeerCredits"
  | "isSeerCreditsAdded"
  | "isAddingCollateral"
  | "isCollateralAdded"
  | "isProcessingMarkets"
  | "isLoadingQuotes"
  | "isPredictionSuccessful"
  | "isSending"
  | "chunk"
  | "tradeNotes"
  | "stop"
  | "receipt"
>;

interface IPredictSteps extends Progress {
  tradeExecutor?: Address;
  toBeAdded: bigint;
  /** False while a balance it is worked out from is not read */
  isToBeAddedKnown: boolean;
  toBeAddedSeerCredits?: bigint;
}

/** What the app does before the wallet has something to answer */
const preparing = (now: Progress) => {
  if (now.isCheckingMarkets)
    return {
      title: "Checking the market prices",
      note: "Nothing has been sent yet.",
    };
  if (now.isProcessingMarkets)
    return {
      title: "Working out your prediction",
      note: "This reads the price of every asset. There is nothing to do for you right now.",
    };
  if (now.isLoadingQuotes)
    return {
      title: "Getting the prices for your trades",
      note: "There is nothing to do for you right now.",
    };
  return {
    title: now.isCreatingWallet
      ? "Preparing your Trade Wallet"
      : now.isAddingCollateral || now.isAddingSeerCredits
        ? "Preparing the deposit"
        : "Preparing your trades",
    note: "Your wallet asks you to confirm in a moment.",
  };
};

const STILL_MS = 15_000;

/**
 * The steps of a prediction, and under them what happens now: whose turn it is, what became of it, or why it
 * stopped and where the money is.
 */
const PredictSteps: React.FC<IPredictSteps> = ({
  tradeExecutor,
  toBeAdded,
  isToBeAddedKnown,
  toBeAddedSeerCredits = 0n,
  ...now
}) => {
  const state = (isDone: boolean, isNow: boolean) =>
    isDone ? ("done" as const) : isNow ? ("now" as const) : ("todo" as const);
  const steps = [
    {
      key: "wallet",
      title: tradeExecutor ? "Trade Wallet" : "Create a Trade Wallet",
      note: tradeExecutor
        ? shortenAddress(tradeExecutor)
        : "Only once. It holds the money you predict with.",
      state: state(!!tradeExecutor, now.isCreatingWallet),
    },
    ...(toBeAddedSeerCredits > 0n
      ? [
          {
            key: "credits",
            title: "Add your Credits",
            note: `${formatValue(toBeAddedSeerCredits)} Credits to your Trade Wallet`,
            state: state(now.isSeerCreditsAdded, now.isAddingSeerCredits),
          },
        ]
      : []),
    ...(toBeAdded > 0n
      ? [
          {
            key: "deposit",
            title: "Add sDAI",
            note: isToBeAddedKnown
              ? `${formatValue(toBeAdded)} sDAI to your Trade Wallet`
              : "How much, once your balance is read",
            state: state(now.isCollateralAdded, now.isAddingCollateral),
          },
        ]
      : []),
    {
      key: "predict",
      title: "Make the prediction",
      note:
        now.chunk && now.isSending
          ? `Transaction ${now.chunk.current} of ${now.chunk.total}`
          : undefined,
      state: state(
        now.isPredictionSuccessful,
        now.isSending &&
          !now.isCheckingMarkets &&
          !now.isCreatingWallet &&
          !now.isAddingCollateral &&
          !now.isAddingSeerCredits,
      ),
    },
  ];
  const at = steps.findIndex((step) => step.state === "now");
  const { title, note } = preparing(now);
  const isLong = useAfter(STILL_MS, title);

  return (
    <div className="mt-5 flex w-full flex-col gap-4">
      <StepList steps={steps} />
      {now.isSending ? (
        <TxProgress
          step={
            at < 0
              ? undefined
              : [
                  `Step ${at + 1} of ${steps.length}`,
                  now.chunk &&
                    `transaction ${now.chunk.current} of ${now.chunk.total}`,
                ]
                  .filter(Boolean)
                  .join(", ")
          }
          preparing={title}
          note={isLong ? `Still working on it. ${note}` : note}
        />
      ) : null}
      {now.tradeNotes && now.tradeNotes.length > 0 ? (
        <StateBox kind="stopped" title="Worth knowing">
          {now.tradeNotes.join("\n")}
        </StateBox>
      ) : null}
      {now.stop && !now.isSending ? (
        <StateBox follow kind={now.stop.kind} title={now.stop.title}>
          {now.stop.text}{" "}
          {now.stop.hash ? <TxLink hash={now.stop.hash} /> : null}
        </StateBox>
      ) : null}
      {now.receipt ? (
        <TxReceipt title="Prediction made" {...now.receipt} />
      ) : null}
    </div>
  );
};

export default PredictSteps;
