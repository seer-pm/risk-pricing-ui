/*
  What a prediction says when it stops. No imports, so the node tests can load it as is.
*/

export type PredictionStop = {
  kind: "needs" | "stopped" | "failed" | "unknown";
  title: string;
  text: string;
  /** The transaction it is about, when there is one to look up */
  hash?: string;
};

/** What an attempt has already done on chain */
export type Attempt = {
  /** It made the Trade Wallet, and paid the network fee for that */
  created: boolean;
  deposited: boolean;
  traded: boolean;
};
export const NOTHING_DONE: Attempt = {
  created: false,
  deposited: false,
  traded: false,
};

/** Only over an attempt that did nothing yet: making the Trade Wallet costs a network fee */
export const noMoneyMoved = ({ created, deposited, traded }: Attempt) =>
  created || deposited || traded ? undefined : "No money was moved.";

/** How far it had come when it stopped, on top of what stopped it */
export const predictionStop = (
  outcome: PredictionStop,
  attempt: Attempt,
  /** The account the Trade Wallet belongs to, when the wallet is on another one now */
  owner?: string,
): PredictionStop => {
  // "predict again" is the wrong advice while this one can still go through
  if (outcome.kind === "unknown") return outcome;
  if (attempt.traded)
    return { ...outcome, title: "Only a part of your prediction went through" };
  if (attempt.created || attempt.deposited || outcome.kind === "failed")
    return {
      ...outcome,
      title: "Your prediction was not made",
      text: withDeposit(outcome.text, attempt, owner) ?? "",
    };
  return outcome;
};

/**
 * A press reads every pool, and the price index allows only so many questions per 10 seconds: a second press right
 * after a stop is refused. The same words fit any other failed read.
 */
export const poolUnreadable = (name: string) =>
  `Could not read the price of ${name} just now. Nothing was traded. Please wait 10 seconds and try again.`;

/** The pools' prices can't all be right at once, and asking again gives the same answer until a trade fixes it */
export const pricesOutOfLine = (assets: { name: string; price: number }[]) => {
  const sum = assets.reduce((all, { price }) => all + price, 0);
  const top = assets.reduce((a, b) => (b.price > a.price ? b : a));
  const who = sum > 1 ? `The price of ${top.name}` : "An asset's price";
  return `${who} is out of line with the rest of the market. Trading is paused until it is corrected. Nothing was traded.`;
};

/** After the wallet changed accounts "your Trade Wallet" would be the wrong one: only `owner` can use this one */
export const restIsWith = (owner: string) =>
  `Nothing is lost: the tokens and sDAI are in the Trade Wallet of ${owner}. Predict again with that account to finish.`;

/**
 * The money that a stopped attempt had already moved is easy to think lost, and so is the fee for a new Trade Wallet.
 * Once part of it has traded, the message itself says what went through and where the rest is.
 */
export const withDeposit = (
  message: string | undefined,
  attempt: Attempt,
  /** The account the Trade Wallet belongs to, when the wallet is on another one now */
  owner?: string,
) =>
  !(attempt.created || attempt.deposited) || attempt.traded
    ? message
    : [
        message,
        attempt.created &&
          `${owner ? `The Trade Wallet of ${owner}` : "Your Trade Wallet"} was created, and its network fee is paid.${attempt.deposited ? "" : " No deposit was made."}`,
        attempt.deposited &&
          (owner
            ? `Your deposit is in the Trade Wallet of ${owner}. With that account you can use it or withdraw it.`
            : "Your deposit is in your Trade Wallet. Predict again to use it, or withdraw it."),
      ]
        .filter(Boolean)
        .join("\n");
