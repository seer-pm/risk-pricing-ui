// node --test (yarn test). What a transaction that did not go through says, and what one that did has moved.
import assert from "node:assert/strict";
import { it } from "node:test";

import {
  InsufficientFundsError,
  TransactionExecutionError,
  UserRejectedRequestError,
} from "viem";

import { netMoves } from "./txMoves.ts";
import {
  NO_FEE,
  REJECTED,
  REPLACED,
  RevertedError,
  txOutcome,
  txProblem,
  UNCONFIRMED,
  UnconfirmedError,
  UNREACHABLE,
} from "./txProblem.ts";

const HASH = `0x${"ab".repeat(32)}`;
const sendFailed = (cause) =>
  new TransactionExecutionError(cause, { account: null });

it("says in plain words why it was not sent", () => {
  const rejected = sendFailed(new UserRejectedRequestError(new Error("no")));
  assert.deepEqual(txProblem(rejected, "raw"), { message: REJECTED });
  const poor = sendFailed(new InsufficientFundsError());
  assert.deepEqual(txProblem(poor, "raw"), { message: NO_FEE });
  assert.deepEqual(txProblem(new TypeError("Failed to fetch"), "raw"), {
    message: UNREACHABLE,
  });
  const internal = Object.assign(new Error("Internal JSON-RPC error."), {
    code: -32603,
  });
  assert.match(txProblem(internal, "raw").message, /wallet could not send/);
});

it("keeps the app's own words, and never says nothing", () => {
  assert.equal(
    txProblem(new Error("Nothing to trade."), undefined).message,
    "Nothing to trade.",
  );
  assert.equal(txProblem(new Error("long"), "Short.").message, "Short.");
  assert.ok(txProblem(undefined).message);
  assert.ok(txProblem(new Error("")).message);
});

it("links the one that was sent: unconfirmed is not called failed", () => {
  const waiting = txProblem(new UnconfirmedError(HASH));
  assert.deepEqual(waiting, { message: UNCONFIRMED, hash: HASH });
  assert.doesNotMatch(waiting.message, /fail/i);
  const undone = txProblem(new RevertedError(HASH, "Too little received"));
  assert.equal(undone.hash, HASH);
  assert.match(undone.message, /price moved too far.*changed nothing/);
  assert.match(
    txProblem(new RevertedError(HASH, "out of gas")).message,
    /failed on Gnosis \(out of gas\)/,
  );
  assert.match(txProblem(new RevertedError(HASH)).message, /on Gnosis\. It/);
});

it("a No in the wallet is not a failure, and says where the money is", () => {
  const still = "Your money is still in your account.";
  const no = sendFailed(new UserRejectedRequestError(new Error("no")));
  assert.deepEqual(txOutcome(no, "raw", still), {
    kind: "stopped",
    title: "Nothing was sent",
    text: `${REJECTED} ${still}`,
  });
  // it was sent, and the one in its place cost a fee
  assert.deepEqual(txOutcome(new Error(REPLACED), REPLACED, still), {
    kind: "stopped",
    title: "Cancelled in your wallet",
    text: REPLACED,
  });
  assert.equal(
    txOutcome(sendFailed(new InsufficientFundsError())).kind,
    "failed",
  );
});

it("one that can still go through is neither, and never says that the money is still there", () => {
  const still = "Your money is still in your account.";
  const waiting = txOutcome(new UnconfirmedError(HASH), undefined, still);
  assert.equal(waiting.kind, "unknown");
  assert.equal(waiting.title, "Sent, but not confirmed yet");
  assert.equal(waiting.hash, HASH);
  assert.match(waiting.text, /^It can still go through/);
  assert.doesNotMatch(waiting.text, /still in your account/);
  // the ones before it in a longer trade
  assert.match(
    txOutcome(new UnconfirmedError(HASH, `${UNCONFIRMED}\n1 of 3 went through`))
      .text,
    /1 of 3 went through$/,
  );
  const undone = txOutcome(new RevertedError(HASH), undefined, still);
  assert.equal(undone.kind, "failed");
  assert.equal(undone.hash, HASH);
  // the fee was paid: nothing is promised about the rest
  assert.doesNotMatch(undone.text, /still in your account/);
  // an unknown error does not say what became of the money
  assert.doesNotMatch(txOutcome(new Error("odd"), "Odd.", still).text, /money/);
});

it("adds up what a wallet paid and got, per token", () => {
  const topic = (address) => `0x${address.slice(2).padStart(64, "0")}`;
  const transfer = (address, from, to, value) => ({
    address,
    topics: [
      "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
      topic(from),
      topic(to),
    ],
    data: `0x${value.toString(16)}`,
  });
  const me = "0x00000000000000000000000000000000000000aA";
  const pool = "0x00000000000000000000000000000000000000bb";
  const receipts = [
    {
      logs: [
        transfer("0xDA1", me, pool, 10n),
        transfer("0xF00", pool, me, 7n),
        transfer("0xF00", me, pool, 7n),
        { address: "0xDA1", topics: ["0x01"], data: "0x" },
      ],
    },
    { logs: [transfer("0xda1", pool, me, 4n), transfer("0xA", pool, me, 3n)] },
  ];
  assert.deepEqual(
    [...netMoves(receipts, me)],
    [
      ["0xda1", -6n],
      ["0xa", 3n],
    ],
  );
});
