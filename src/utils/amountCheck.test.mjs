// node --test (yarn test). When a dialog refuses an amount, and what it says.
import assert from "node:assert/strict";
import { it } from "node:test";

import {
  BALANCE_UNREADABLE,
  checkAmount,
  completeSets,
  NOT_ENOUGH,
  XDAI_KEPT_FOR_FEE,
} from "./amountCheck.ts";

// digits that a number, or text with two decimals, would round
const BALANCE = 2_999_999_999_999_999_999n;

it("lets the full balance through and refuses the smallest bit more", () => {
  assert.deepEqual(checkAmount({ amount: BALANCE, balance: BALANCE }), {
    spendable: BALANCE,
    isBlocked: false,
  });
  const over = checkAmount({ amount: BALANCE + 1n, balance: BALANCE });
  assert.equal(over.isBlocked, true);
  assert.equal(over.problem, NOT_ENOUGH);
});

it("stops while the balance is still read, and checks the same amount once it is there", () => {
  const amount = 5n;
  const reading = checkAmount({ amount });
  assert.equal(reading.isBlocked, true);
  assert.equal(reading.problem, undefined);
  assert.equal(reading.spendable, undefined); // shown as "Reading your balance…"
  assert.equal(checkAmount({ amount, balance: 4n }).problem, NOT_ENOUGH);
  assert.equal(checkAmount({ amount, balance: 5n }).isBlocked, false);
});

it("says so when the balance can't be read", () => {
  const failed = checkAmount({ amount: 5n, unreadable: true });
  assert.equal(failed.isBlocked, true);
  assert.equal(failed.problem, BALANCE_UNREADABLE);
  // a later failed refresh leaves the last known balance in place
  assert.equal(
    checkAmount({ amount: 5n, balance: 5n, unreadable: true }).isBlocked,
    false,
  );
});

it("keeps some xDAI back for the fee", () => {
  const kept = XDAI_KEPT_FOR_FEE;
  const balance = 5n * 10n ** 18n;
  const { spendable } = checkAmount({ balance, kept });
  assert.equal(spendable, balance - kept);
  assert.equal(
    checkAmount({ amount: spendable, balance, kept }).isBlocked,
    false,
  );
  const all = checkAmount({ amount: balance, balance, kept });
  assert.equal(all.isBlocked, true);
  assert.match(all.problem, /^Not enough balance\. Leave 0\.01 xDAI/);
  // more than there is: the fee is not the reason
  assert.equal(
    checkAmount({ amount: balance + 1n, balance, kept }).problem,
    NOT_ENOUGH,
  );
  assert.equal(checkAmount({ balance: 1n, kept }).spendable, 0n);
});

it("counts complete sets: the smallest balance, and only if every token was read", () => {
  assert.equal(completeSets([5n, 3n, 9n], 3), 3n);
  assert.equal(completeSets([5n, 0n, 9n], 3), 0n);
  assert.equal(completeSets([5n, 3n], 3), undefined);
  assert.equal(completeSets([5n, undefined, 9n], 3), undefined);
  // what a failed read gives
  assert.equal(completeSets([], 3), undefined);
  assert.equal(completeSets(undefined, 3), undefined);
  assert.equal(completeSets([], 0), undefined);
});
