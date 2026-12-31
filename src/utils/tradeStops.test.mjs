// node --test (yarn test). What a prediction says when it stops.
import assert from "node:assert/strict";
import { it } from "node:test";

import {
  noMoneyMoved,
  NOTHING_DONE,
  poolUnreadable,
  predictionStop,
  pricesOutOfLine,
  restIsWith,
  withDeposit,
} from "./tradeStops.ts";

it("says how far a prediction had come", () => {
  const no = {
    kind: "stopped",
    title: "Nothing was sent",
    text: "You said no.",
  };
  const none = NOTHING_DONE;
  assert.deepEqual(predictionStop(no, none), no);
  // the deposit was sent, so "Nothing was sent" would be false
  const after = predictionStop(no, { ...NOTHING_DONE, deposited: true });
  assert.equal(after.kind, "stopped");
  assert.equal(after.title, "Your prediction was not made");
  assert.match(
    after.text,
    /^You said no\.\nYour deposit is in your Trade Wallet/,
  );
  const part = predictionStop(no, {
    ...NOTHING_DONE,
    deposited: true,
    traded: true,
  });
  assert.equal(part.title, "Only a part of your prediction went through");
  assert.equal(part.text, "You said no.");
  const failed = { kind: "failed", title: "That did not work", text: "Odd." };
  assert.equal(
    predictionStop(failed, none).title,
    "Your prediction was not made",
  );
  // it can still go through: not a word about trying again
  const waiting = {
    kind: "unknown",
    title: "Sent",
    text: "Look.",
    hash: "0x1",
  };
  for (const attempt of [
    none,
    { ...NOTHING_DONE, deposited: true, traded: true },
  ])
    assert.deepEqual(predictionStop(waiting, attempt), waiting);
});

it("says where the deposit is, only when there was one", () => {
  const none = NOTHING_DONE;
  assert.equal(withDeposit("Stopped.", none), "Stopped.");
  assert.equal(withDeposit(undefined, none), undefined);
  const deposit = { ...NOTHING_DONE, deposited: true };
  assert.equal(
    withDeposit("Stopped.", deposit),
    "Stopped.\nYour deposit is in your Trade Wallet. Predict again to use it, or withdraw it.",
  );
  assert.match(withDeposit(undefined, deposit), /^Your deposit is in/);
});

it("names whose Trade Wallet it is once the wallet is on another account", () => {
  const message = withDeposit(
    "Stopped.",
    { ...NOTHING_DONE, deposited: true },
    "0xAAAA…aaaa",
  );
  assert.match(
    message,
    /^Stopped\.\nYour deposit is in the Trade Wallet of 0xAAAA…aaaa\./,
  );
  assert.doesNotMatch(message, /your Trade Wallet/);
  assert.match(restIsWith("0xAAAA…aaaa"), /in the Trade Wallet of 0xAAAA…aaaa/);
});

it("adds nothing once part has traded: that message already says where the money is", () => {
  assert.equal(
    withDeposit("1 of 2 went through.", {
      ...NOTHING_DONE,
      deposited: true,
      traded: true,
    }),
    "1 of 2 went through.",
  );
});

it("asks for a wait when a price can't be read", () => {
  assert.match(poolUnreadable("USDC"), /USDC.*wait 10 seconds and try again/);
});

it("names the asset only when one price explains it", () => {
  const rest = [
    { name: "USDC", price: 0.1 },
    { name: "rETH", price: 0.07 },
  ];
  const out = pricesOutOfLine([...rest, { name: "avETH", price: 0.9 }]);
  assert.match(out, /^The price of avETH is out of line/);
  assert.match(out, /paused until it is corrected/);
  assert.match(pricesOutOfLine(rest), /^An asset's price is out of line/);
});

it("a new Trade Wallet cost a fee: a No after it never says that nothing was sent or moved", () => {
  const created = { ...NOTHING_DONE, created: true };
  assert.equal(noMoneyMoved(NOTHING_DONE), "No money was moved.");
  assert.equal(noMoneyMoved(created), undefined);
  assert.equal(noMoneyMoved({ ...NOTHING_DONE, deposited: true }), undefined);

  const no = {
    kind: "stopped",
    title: "Nothing was sent",
    text: "You said no.",
  };
  assert.deepEqual(predictionStop(no, created), {
    kind: "stopped",
    title: "Your prediction was not made",
    text: "You said no.\nYour Trade Wallet was created, and its network fee is paid. No deposit was made.",
  });
  const later = predictionStop(no, { ...created, deposited: true }).text;
  assert.match(
    later,
    /was created, and its network fee is paid\.\nYour deposit/,
  );
  assert.doesNotMatch(later, /No deposit/);
  assert.match(
    predictionStop(no, created, "0xAAAA…aaaa").text,
    /^You said no\.\nThe Trade Wallet of 0xAAAA…aaaa was created/,
  );
});
