import React from "react";

import { useSentTxStore } from "@/store/sentTxStore";

import { formatError } from "@/utils/formatError";
import { txProblem } from "@/utils/txProblem";
import { WalletStopError } from "@/utils/walletGuard";

import { DEFAULT_CHAIN } from "@/consts";

import { DialogActions, KitButton } from "./KitDialog";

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

/** "Sent, waiting", with the link, once the wallet has sent it */
export const SentNote: React.FC<{ busy: boolean }> = ({ busy }) => {
  const hash = useSentTxStore((state) => state.hash);
  if (!busy || !hash) return null;
  return (
    <div className="rl-tx" role="status">
      <p>Sent. Waiting for Gnosis to confirm it.</p>
      <TxLink hash={hash} />
    </div>
  );
};

/**
 * Above a dialog's buttons: that it was sent, then why it failed. What the wallet's network or account stopped is
 * said by GnosisAction, beside the button.
 */
export const TxStatus: React.FC<{ busy: boolean; error?: Error | null }> = ({
  busy,
  error,
}) => {
  if (busy) return <SentNote busy />;
  if (!error || error instanceof WalletStopError) return null;
  const { message, hash } = txProblem(error, formatError(error));
  return (
    <div className="rl-tx is-neg" role="alert">
      <p>{message}</p>
      {hash ? <TxLink hash={hash} /> : null}
    </div>
  );
};

/** What was paid, what came back, and where to look it up */
export const TxReceipt: React.FC<{
  title: string;
  rows: { label: string; value: string }[];
  hashes: string[];
}> = ({ title, rows, hashes }) => (
  <div className="rl-tx is-pos" role="status">
    <p className="rl-tx-h">{title}</p>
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
  </div>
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
