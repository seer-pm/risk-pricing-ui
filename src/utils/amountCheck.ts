/* No imports, so the node tests can load it as is. All amounts are the chain's whole numbers, never shown text. */

export const NOT_ENOUGH = "Not enough balance.";
export const BALANCE_UNREADABLE =
  "Could not read the balance. Close this and open it again.";
/** The network fee of an xDAI deposit comes out of the same xDAI. Far more than one costs, also on a busy day. */
export const XDAI_KEPT_FOR_FEE = 10n ** 16n;
const LEAVE_FOR_FEE = "Leave 0.01 xDAI for the network fee.";

/**
 * What the dialog says about the amount, and whether it stops the button and Enter. Worked out on every render,
 * so an amount typed before the balance is there is checked once it is.
 */
export const checkAmount = ({
  amount = 0n,
  balance,
  unreadable,
  kept = 0n,
}: {
  amount?: bigint;
  /** Undefined until it is read */
  balance?: bigint;
  /** Reading it failed, as opposed to still under way */
  unreadable?: boolean;
  /** The part of the balance that has to stay for the fee */
  kept?: bigint;
}): {
  /** What can be sent: "Max" */
  spendable?: bigint;
  /** Wrong with the amount or the reading: shown in red */
  problem?: string;
  isBlocked: boolean;
} => {
  if (balance === undefined)
    return {
      problem: unreadable ? BALANCE_UNREADABLE : undefined,
      isBlocked: true,
    };
  const spendable = balance > kept ? balance - kept : 0n;
  if (amount <= spendable) return { spendable, isBlocked: false };
  return {
    spendable,
    problem: amount <= balance ? `${NOT_ENOUGH} ${LEAVE_FOR_FEE}` : NOT_ENOUGH,
    isBlocked: true,
  };
};

/** A complete set burns one of every token, so the smallest balance decides. Undefined unless all were read. */
export const completeSets = (
  balances: readonly (bigint | undefined)[] | undefined,
  tokens: number,
): bigint | undefined => {
  if (!balances || tokens === 0 || balances.length !== tokens) return undefined;
  let smallest: bigint | undefined;
  for (const balance of balances) {
    if (typeof balance !== "bigint") return undefined;
    if (smallest === undefined || balance < smallest) smallest = balance;
  }
  return smallest;
};

/**
 * Around an amount field (onBeforeInputCapture). The kit's field shows a lone "-" without telling anyone, so the
 * amount from before it would still be sent.
 */
export const refuseMinus = (e: {
  nativeEvent: Event;
  preventDefault: () => void;
}) => {
  if ((e.nativeEvent as InputEvent).data?.includes("-")) e.preventDefault();
};
