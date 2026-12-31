import { create } from "zustand";

/**
 * Where the request that is under way stands, for the open dialog to say (TxStatus). Only shown, never decided on:
 * the wallet is asked to `send` or to `sign`, then `hash` is what it sent and is waited for.
 */
export const useSentTxStore = create<{
  asking?: "send" | "sign";
  hash?: string;
}>(() => ({}));

export const setSentTx = (hash?: string) => useSentTxStore.setState({ hash });

/** Marks the time in which the wallet itself has the request, and nothing else */
export const whileAsking = async <T>(
  asking: "send" | "sign",
  request: () => Promise<T>,
): Promise<T> => {
  useSentTxStore.setState({ asking });
  try {
    return await request();
  } finally {
    useSentTxStore.setState({ asking: undefined });
  }
};
