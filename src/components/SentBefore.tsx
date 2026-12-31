"use client";

import React, { useCallback, useEffect, useState } from "react";

import {
  forgetSent,
  lookUpSent,
  sentBefore,
  type SentState,
} from "@/utils/sentBefore";

import { GNOSIS_RPC } from "@/consts";

import { KitButton } from "./KitDialog";
import { StateBox, type StateKind } from "./StateBox";

const NODES = [GNOSIS_RPC, "https://rpc.gnosischain.com"].filter(
  (node): node is string => !!node,
);
const ASK_AGAIN_MS = 5000;
/** Gnosis has a block every 5 seconds: one that is not in by now needs a look by the reader */
const GIVE_UP_MS = 120_000;

const TEXTS: Record<
  SentState | "reading" | "unknown",
  { kind: StateKind; title: string; text: string }
> = {
  reading: {
    kind: "working",
    title: "Looking up your last transaction",
    text: "It was sent from this browser.",
  },
  waiting: {
    kind: "working",
    title: "Your last transaction is on its way",
    text: "It is sent, and Gnosis has not confirmed it yet. Do not send it again.",
  },
  done: {
    kind: "done",
    title: "Your last transaction went through",
    text: "If it was one step of a prediction, this page does not know if the steps after it were sent. If the prediction is open in another tab, look there, or else in your wallet. What is left is in your Trade Wallet.",
  },
  failed: {
    kind: "failed",
    title: "Your last transaction did not go through",
    text: "It changed nothing, only the network fee was paid.",
  },
  unknown: {
    kind: "unknown",
    title: "Not known yet",
    text: "This page could not find out what became of your last transaction. It can still go through. Look it up before you send anything again.",
  },
};

/**
 * After a reload or a closed tab: what became of the transaction that was still on its way. It only looks, and
 * never sends or offers to send. No wallet code: it is on every page.
 */
const SentBefore: React.FC = () => {
  const [hash, setHash] = useState<string>();
  const [state, setState] = useState<keyof typeof TEXTS>("reading");
  const [round, setRound] = useState(0);
  useEffect(() => setHash(sentBefore()), []);

  useEffect(() => {
    if (!hash) return;
    let live = true;
    let id: ReturnType<typeof setTimeout>;
    const until = Date.now() + GIVE_UP_MS;
    const look = async () => {
      const found = await lookUpSent(hash, NODES);
      if (!live) return;
      if (found === "done" || found === "failed") {
        forgetSent(hash);
        setState(found);
        return;
      }
      if (Date.now() > until) {
        setState("unknown");
        return;
      }
      if (found) setState(found);
      id = setTimeout(look, ASK_AGAIN_MS);
    };
    look();
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [hash, round]);

  const checkAgain = useCallback(() => {
    setState("reading");
    setRound((n) => n + 1);
  }, []);

  if (!hash) return null;
  const { kind, title, text } = TEXTS[state];
  return (
    <div className="rl-sent">
      <StateBox
        kind={kind}
        title={title}
        actions={
          <>
            {state === "unknown" ? (
              <KitButton small onClick={checkAgain}>
                Check again
              </KitButton>
            ) : null}
            <KitButton
              small
              variant="secondary"
              onClick={() => setHash(undefined)}
            >
              Close
            </KitButton>
          </>
        }
      >
        {text}{" "}
        <a
          href={`https://gnosisscan.io/tx/${hash}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View transaction
        </a>
      </StateBox>
    </div>
  );
};

export default SentBefore;
