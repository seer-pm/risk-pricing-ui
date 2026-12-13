/*
  What a prediction says when it stops. No imports, so the node tests can load it as is.
*/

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

/** The money that a stopped attempt had already moved is easy to think lost */
export const withDeposit = (
  message: string | undefined,
  attempt: { deposited: boolean; traded: boolean },
) =>
  !attempt.deposited
    ? message
    : [
        message,
        attempt.traded
          ? "What is left of your deposit is in your Trade Wallet. Predict again to use it, or withdraw it."
          : "Your deposit is in your Trade Wallet. Predict again to use it, or withdraw it.",
      ]
        .filter(Boolean)
        .join("\n");
