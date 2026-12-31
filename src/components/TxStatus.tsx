import React from "react";

import { useSentTxStore } from "@/store/sentTxStore";

import { formatError } from "@/utils/formatError";
import { txOutcome } from "@/utils/txProblem";
import { WalletStopError } from "@/utils/walletGuard";

import { DEFAULT_CHAIN } from "@/consts";

import { DialogActions, KitButton } from "./KitDialog";
import { StateBox, useAfter } from "./StateBox";

export const TxLink: React.FC<{ hash: string; children?: React.ReactNode }> = ({
  hash,
  children = "View transaction",
}) => (
  <a
    className="rl-tx-link"
    href={`${DEFAULT_CHAIN.blockExplorers.default.url}/tx/${hash}`}
    target="_blank"
    rel="noopener noreferrer"
  >
    {children}
  </a>
);

/** Gnosis has a block every 5 seconds and two are waited for: past this it is no longer the usual wait */
const SLOW_MS = 30_000;
/** By now a wallet window that was seen would have been answered */
const UNSEEN_MS = 20_000;

/** Whose turn it is, from the press until the network has confirmed */
export const TxProgress: React.FC<{
  /** What the app itself is doing while the wallet has nothing to answer */
  preparing?: string;
  note?: React.ReactNode;
  step?: string;
}> = ({
  preparing = "Preparing the transaction",
  note = "Your wallet asks you to confirm in a moment.",
  step,
}) => {
  const { asking, hash } = useSentTxStore();
  const phase = hash ?? asking;
  const isUnseen = useAfter(UNSEEN_MS, phase);
  const isSlow = useAfter(SLOW_MS, phase);
  // most of the time the wallet opens at once
  const isShown = useAfter(300);
  if (hash)
    return (
      <StateBox
        follow
        kind="working"
        step={step}
        title="Sent. Waiting for Gnosis to confirm it."
      >
        {isSlow
          ? "This takes longer than usual. It is already sent, so do not send it again. "
          : "There is nothing more to do in your wallet. Keep this page open. "}
        <TxLink hash={hash} />
      </StateBox>
    );
  if (asking)
    return (
      <StateBox
        follow
        kind="asks"
        step={step}
        title={
          asking === "sign" ? "Sign in your wallet" : "Confirm in your wallet"
        }
      >
        {isUnseen
          ? "Your wallet has not answered yet. Its window can be behind this one. On a phone, open the wallet app. "
          : "Open your wallet and approve the request. "}
        {asking === "sign"
          ? "A signature is free and moves no money."
          : "Nothing is sent until you do."}
      </StateBox>
    );
  if (!isShown) return null;
  return (
    <StateBox follow kind="working" step={step} title={preparing}>
      {note}
    </StateBox>
  );
};

/**
 * Above a dialog's buttons: who has to act now, then what became of it. What the wallet's network or account stopped
 * is said by GnosisAction, beside the button.
 */
export const TxStatus: React.FC<{
  busy: boolean;
  error?: Error | null;
  /** Where the money is while nothing was sent: "in your account" */
  money?: string;
}> = ({ busy, error, money }) => {
  if (busy) return <TxProgress />;
  if (!error || error instanceof WalletStopError) return null;
  const { kind, title, text, hash } = txOutcome(
    error,
    formatError(error),
    money && `Your money is still ${money}.`,
  );
  return (
    <StateBox follow kind={kind} title={title}>
      {text} {hash ? <TxLink hash={hash} /> : null}
    </StateBox>
  );
};

/** The button's own words, or "Try again" once the last try is over and changed nothing */
export const againLabel = (label: string, error?: Error | null) =>
  !error ||
  error instanceof WalletStopError ||
  // that one can still go through
  txOutcome(error).kind === "unknown"
    ? label
    : "Try again";

/** What was paid, what came back, and where to look it up */
export const TxReceipt: React.FC<{
  title: string;
  rows: { label: string; value: string }[];
  hashes: string[];
}> = ({ title, rows, hashes }) => (
  <StateBox follow kind="done" title={title} className="rl-tx">
    <dl>
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
    {hashes.map((hash, index) => (
      <TxLink key={hash} hash={hash}>
        {hashes.length > 1 ? `View transaction ${index + 1}` : undefined}
      </TxLink>
    ))}
  </StateBox>
);

/** In place of the form once it went through: the dialog used to close without a word */
export const TxDone: React.FC<
  React.ComponentProps<typeof TxReceipt> & { onDone: () => void }
> = ({ onDone, ...receipt }) => (
  <>
    <TxReceipt {...receipt} />
    <DialogActions>
      <KitButton autoFocus onClick={onDone}>
        Done
      </KitButton>
    </DialogActions>
  </>
);
