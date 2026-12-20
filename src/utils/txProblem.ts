/*
  Why a transaction did not go through, in plain words. No imports, so the node tests can load it as is.
*/

/** Sent, and the network has not said yet whether it went through: never to be called a failure */
export class UnconfirmedError extends Error {
  readonly hash: string;
  constructor(hash: string, message = UNCONFIRMED) {
    super(message);
    this.hash = hash;
  }
}

/** Mined, and undone by the network */
export class RevertedError extends Error {
  readonly hash: string;
  constructor(hash: string, reason?: string) {
    super(
      /too little received|too much requested/i.test(reason ?? "")
        ? `The price moved too far while the transaction was on its way, so it was undone. ${UNDONE}`
        : `The transaction failed on Gnosis${reason ? ` (${reason})` : ""}. ${UNDONE}`,
    );
    this.hash = hash;
  }
}

export const UNCONFIRMED =
  "Sent, but not confirmed yet. It can still go through: look it up before you try again, or you may do it twice.";
const UNDONE = "It changed nothing, only the network fee was paid.";
export const REJECTED = "You cancelled the request in your wallet.";
export const NO_FEE = "Not enough xDAI in your account for the network fee.";
export const UNREACHABLE =
  "Could not reach the network. Check your connection and try again.";
export const REPLACED =
  "The transaction was cancelled in your wallet, so nothing was changed.";
const FAILED = "Something went wrong. Please try again.";

type Nested = {
  code?: number;
  name?: string;
  message?: string;
  shortMessage?: string;
  details?: string;
  cause?: unknown;
};

/** `readable` is the app's own wording of the error (utils/formatError), for what is not known here */
export const txProblem = (
  error: unknown,
  readable?: string,
): { message: string; hash?: string } => {
  if (error instanceof UnconfirmedError || error instanceof RevertedError)
    return { message: error.message, hash: error.hash };

  const chain: Nested[] = [];
  let inner = error as Nested | undefined;
  while (inner && chain.length < 10) {
    chain.push(inner);
    inner = inner.cause as Nested | undefined;
  }
  const text = chain
    .map((e) => `${e.name ?? ""} ${e.message ?? ""} ${e.details ?? ""}`)
    .join("\n");
  // The app's own errors are written for the reader already
  const isFromLibrary = chain.some(
    (e) => e.shortMessage !== undefined || e.code !== undefined,
  );

  if (
    chain.some((e) => e.code === 4001) ||
    (isFromLibrary && /user (rejected|denied)/i.test(text))
  )
    return { message: REJECTED };
  if (
    isFromLibrary &&
    /insufficient funds|exceeds the balance of the account/i.test(text)
  )
    return { message: NO_FEE };
  if (
    /HttpRequestError|TimeoutError|failed to fetch|fetch failed|networkerror|took too long/i.test(
      text,
    )
  )
    return { message: UNREACHABLE };
  if (isFromLibrary && /internal (json-rpc )?error/i.test(text))
    return {
      message: "Your wallet could not send the transaction. Please try again.",
    };
  return { message: readable || chain[0]?.message || FAILED };
};
