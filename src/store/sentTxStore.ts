import { create } from "zustand";

/** The transaction that was sent and is being waited for: the open dialog links to it (TxStatus) */
export const useSentTxStore = create<{ hash?: string }>(() => ({}));

export const setSentTx = (hash?: string) => useSentTxStore.setState({ hash });
