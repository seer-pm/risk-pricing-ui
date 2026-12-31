import { useReducer } from "react";

import { Address } from "viem";

import type { PredictionStop } from "@/utils/tradeStops";

export interface PredictState {
  createdTradeWallet?: Address;
  /** Reading the prices before anything is sent */
  isCheckingMarkets: boolean;
  isCreatingWallet: boolean;
  isAddingCollateral: boolean;
  isCollateralAdded: boolean;
  isAddingSeerCredits: boolean;
  isSeerCreditsAdded: boolean;
  isProcessingMarkets: boolean;
  isLoadingQuotes: boolean;
  isPredictionSuccessful: boolean;
  chunkProgressMessage?: string;
  /** Which transaction it is at, when the trades need more than one */
  chunk?: { current: number; total: number };
  /** Why it stopped, and where the money is */
  stop?: PredictionStop;
  /** What the user should know about a prediction that went through. */
  tradeNotes?: string[];
  frozenToBeAdded?: bigint;
  frozenToBeAddedSeerCredits?: bigint;
  error?: string;
  /** The transaction the error is about, when there is one to look up */
  errorHash?: string;
  /** What the prediction moved, and its transactions */
  receipt?: {
    rows: { label: string; value: string }[];
    hashes: string[];
  };
  isSending: boolean;
}

const initialState: PredictState = {
  isCheckingMarkets: false,
  isCreatingWallet: false,
  isAddingCollateral: false,
  isCollateralAdded: false,
  isAddingSeerCredits: false,
  isSeerCreditsAdded: false,
  isProcessingMarkets: false,
  isLoadingQuotes: false,
  isPredictionSuccessful: false,
  isSending: false,
  chunkProgressMessage: undefined,
  chunk: undefined,
  stop: undefined,
  tradeNotes: undefined,
  frozenToBeAdded: undefined,
  frozenToBeAddedSeerCredits: undefined,
  createdTradeWallet: undefined,
  error: undefined,
  errorHash: undefined,
  receipt: undefined,
};

type Action =
  | {
      type: "SET_FLAG";
      key: keyof PredictState;
      value: PredictState[keyof PredictState];
    }
  | { type: "RESET" };

function reducer(state: PredictState, action: Action): PredictState {
  switch (action.type) {
    case "SET_FLAG":
      return { ...state, [action.key]: action.value };
    case "RESET":
      return initialState;
    default:
      return state;
  }
}

export function usePredictState() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const setFlag = <K extends keyof PredictState>(
    key: K,
    value: PredictState[K],
  ) => dispatch({ type: "SET_FLAG", key, value });

  const reset = () => dispatch({ type: "RESET" });

  return { state, setFlag, reset };
}
