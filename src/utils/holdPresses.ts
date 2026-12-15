/** How long presses wait after the wallet arrives on Gnosis: the rest of a double click */
export const SETTLE_MS = 600;

type Target = Pick<EventTarget, "addEventListener" | "removeEventListener">;

// An object, not `true`: Node's EventTarget (the tests) removes a listener added with `true` only for `{ capture }`
const CAPTURE = { capture: true };

const hold = (event: Event) => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

/**
 * For a moment after the wallet arrives on Gnosis from another network, the page takes no press.
 *
 * Many wallets switch without asking, and what takes the place of "Switch to Gnosis" is there at once: the
 * action itself (Sign in, Deposit, Predict), or a button that moved up into the gap. The second press of a
 * double click would land on it. Enter in a form clicks its submit button, so that waits too.
 *
 * Returns what to call with each change of the wallet's network. Riskline has no one root for its wallet parts
 * (the wallet button, the trade card, Predict and the email dialog each load their own), so this is fed from
 * the one wagmi config (Web3Context) and holds `window`: its capture listeners run before React's, also for
 * dialogs and sheets outside the part that asked for the switch.
 */
export const createPressHold = ({
  gnosis,
  target,
  ms = SETTLE_MS,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}: {
  gnosis: number;
  target: Target;
  ms?: number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: never) => void;
}) => {
  let release: (() => void) | undefined;

  return (chainId: number | undefined, previous: number | undefined) => {
    // From another network only: a wallet that connects on Gnosis, or was there all along, is pressed at once
    if (chainId !== gnosis || previous === undefined || previous === gnosis)
      return;
    release?.();
    target.addEventListener("click", hold, CAPTURE);
    target.addEventListener("submit", hold, CAPTURE);
    const timer = setTimer(() => release?.(), ms);
    release = () => {
      clearTimer(timer as never);
      target.removeEventListener("click", hold, CAPTURE);
      target.removeEventListener("submit", hold, CAPTURE);
      release = undefined;
    };
  };
};
