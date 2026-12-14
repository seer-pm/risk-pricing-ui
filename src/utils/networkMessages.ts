/* No imports, so the node tests can load it as is. */

export const SWITCH_REFUSED =
  "Your wallet is still on another network. Switch it to Gnosis to go on.";
export const SWITCH_WAITING =
  "Your wallet already has a request waiting. Open the wallet and answer it first.";
export const SWITCH_SILENT =
  "Your wallet hasn’t switched. Open it, choose Gnosis there, then try again.";
export const SWITCH_UNABLE =
  "Your wallet couldn’t switch to Gnosis. Add or choose Gnosis in the wallet itself, or connect another one.";
export const STILL_CONNECTING =
  "Your wallet is still connecting. Try again in a moment.";

/**
 * Why a wallet did not switch, in plain words. wagmi reports a wallet that can't add Gnosis as "User rejected"
 * too, with the wallet's own answer inside, so the innermost error decides.
 */
export const switchProblem = (error: unknown): string => {
  type Nested = { code?: number; message?: string; cause?: unknown };
  let inner = error as Nested | undefined;
  for (let depth = 0; depth < 10 && inner?.cause; depth++)
    inner = inner.cause as Nested;
  const message = inner?.message ?? "";
  // JSON-RPC "resource unavailable": the wallet shows the first request still
  if (inner?.code === -32002) return SWITCH_WAITING;
  if (inner?.code === 4001 || /reject|denied|cancel/i.test(message))
    return SWITCH_REFUSED;
  return SWITCH_UNABLE;
};
