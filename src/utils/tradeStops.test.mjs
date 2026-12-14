// node --test (yarn test). What a prediction says when it stops.
import assert from "node:assert/strict";
import { it } from "node:test";

import {
  poolUnreadable,
  pricesOutOfLine,
  restIsWith,
  withDeposit,
} from "./tradeStops.ts";

it("says where the deposit is, only when there was one", () => {
  const none = { deposited: false, traded: false };
  assert.equal(withDeposit("Stopped.", none), "Stopped.");
  assert.equal(withDeposit(undefined, none), undefined);
  const deposit = { deposited: true, traded: false };
  assert.equal(
    withDeposit("Stopped.", deposit),
    "Stopped.\nYour deposit is in your Trade Wallet. Predict again to use it, or withdraw it.",
  );
  assert.match(withDeposit(undefined, deposit), /^Your deposit is in/);
});

it("names whose Trade Wallet it is once the wallet is on another account", () => {
  const message = withDeposit(
    "Stopped.",
    { deposited: true, traded: false },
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
    withDeposit("1 of 2 went through.", { deposited: true, traded: true }),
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
