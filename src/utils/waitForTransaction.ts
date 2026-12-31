import { getPublicClient } from "@wagmi/core";
import {
  BaseError,
  type TransactionReceipt,
  WaitForTransactionReceiptTimeoutError,
} from "viem";

import { setSentTx } from "@/store/sentTxStore";
import { config } from "@/wagmiConfig";

import { DEFAULT_CHAIN } from "@/consts";

import { formatError } from "./formatError";
import { forgetSent, rememberSent } from "./sentBefore";
import { REPLACED, RevertedError, UnconfirmedError } from "./txProblem";

type TransactionFn = () => Promise<`0x${string}` | undefined>;

export type TransactionResult =
  | {
      status: true;
      hash: `0x${string}`;
      receipt: TransactionReceipt;
    }
  | {
      status: false;
      hash?: `0x${string}`;
      error: Error;
    };

/**
 * Why a mined transaction reverted, found by replaying it as its own sender
 * against the block before it.
 *
 * wagmi's waitForTransactionReceipt does a replay too, but without the sender:
 * every call into a TradeExecutor then fails its onlyOwner check first, so any
 * revert at all was reported as "Caller is not the owner".
 */
const getRevertReason = async (hash: `0x${string}`, blockNumber: bigint) => {
  const publicClient = getPublicClient(config, { chainId: DEFAULT_CHAIN.id });
  if (!publicClient) return undefined;
  try {
    const tx = await publicClient.getTransaction({ hash });
    await publicClient.call({
      account: tx.from,
      to: tx.to,
      data: tx.input,
      value: tx.value,
      gas: tx.gas,
      blockNumber: blockNumber - 1n,
    });
    // the replay passed, so the cause was specific to its place in the block
    return undefined;
  } catch (e) {
    if (e instanceof BaseError) {
      if (/out of gas/i.test(e.message)) return "out of gas";
      return formatError(e);
    }
    return undefined;
  }
};

/** How long a sent transaction is waited for. Gnosis has a block every 5 seconds. */
const WAIT_MS = 90_000;
const ASK_AGAIN_MS = 2000;

/**
 * Asks until the network answers. Once it is sent, a request that fails says nothing about the transaction, so it
 * asks again; when the time is up it is "not confirmed yet", with the hash to look it up by.
 */
const waitForReceipt = async (hash: `0x${string}`) => {
  const until = Date.now() + WAIT_MS;
  while (Date.now() < until) {
    let isCancelled = false;
    let receipt: TransactionReceipt | undefined;
    try {
      receipt = await getPublicClient(config, {
        chainId: DEFAULT_CHAIN.id,
      })?.waitForTransactionReceipt({
        hash,
        confirmations: 2,
        timeout: until - Date.now(),
        // "Cancel" in the wallet sends another one in its place, and that one succeeds
        onReplaced: ({ reason }) => {
          isCancelled = reason !== "repriced";
        },
      });
    } catch (e) {
      if (e instanceof WaitForTransactionReceiptTimeoutError) break;
    }
    if (isCancelled) throw new Error(REPLACED);
    if (receipt) return receipt;
    await new Promise((resolve) => setTimeout(resolve, ASK_AGAIN_MS));
  }
  throw new UnconfirmedError(hash);
};

/**
 * Wraps a wagmi write contract call to wait for the transaction to be confirmed.
 * @param transactionFn A function that calls wagmi's writeContract or writeContractAsync and
 *                      returns a promise for the transaction hash.
 * @returns A promise that resolves with the transaction result.
 */
export const waitForTransaction = async (
  transactionFn: TransactionFn,
): Promise<TransactionResult> => {
  let hash: `0x${string}` | undefined;
  let sent: `0x${string}` | undefined;
  let isKnown = true;
  try {
    sent = hash = await transactionFn();

    if (!hash) {
      const error = new Error("Transaction failed to send or was rejected.");
      return { status: false, error };
    }

    setSentTx(hash);
    // for a page that is closed or reloaded before the answer (components/SentBefore)
    rememberSent(hash);
    const receipt = await waitForReceipt(hash);
    // another one than was sent, if the wallet sped it up
    hash = receipt.transactionHash;

    if (receipt.status === "reverted") {
      const reason = await getRevertReason(hash, receipt.blockNumber);
      return { status: false, hash, error: new RevertedError(hash, reason) };
    }

    return { status: true, hash, receipt };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    isKnown = !(e instanceof UnconfirmedError);
    const error =
      e instanceof Error ? e : new Error(String(e.shortMessage ?? e.message));
    return { status: false, hash, error };
  } finally {
    setSentTx(undefined);
    if (sent && isKnown) forgetSent(sent);
  }
};
