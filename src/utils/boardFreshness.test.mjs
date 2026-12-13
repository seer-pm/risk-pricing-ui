// node --test (yarn test). How long the page keeps asking for newer numbers.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { describe, it } from "node:test";

import {
  askAgainIn,
  isBehindTrade,
  newerOf,
  refreshLimit,
} from "./boardFreshness.ts";

const T0 = Date.parse("2026-12-13T08:00:00Z");
const at = (seconds, livePrices = true) => ({
  readAt: new Date(T0 + seconds * 1000).toISOString(),
  livePrices,
});
const ask = (board, traded, reads, now) =>
  askAgainIn(board, traded, reads, T0 + now * 1000);

describe("after the reader's own trade", () => {
  it("keeps asking until the numbers are newer than the trade, however many reads that takes", () => {
    for (const reads of [1, 2, 10, 60])
      assert.equal(ask(at(-5), T0, reads, 80), 8_000);
    assert.equal(isBehindTrade(at(-5), T0), true);
  });
  it("doesn't trust a read from the same moment: the index needs a little time", () => {
    assert.equal(isBehindTrade(at(5), T0), true);
    assert.equal(isBehindTrade(at(20), T0), false);
    assert.equal(ask(at(20), T0, 2, 30), false);
  });
  it("nor a read that could not see the pools", () => {
    assert.equal(isBehindTrade(at(60, false), T0), true);
    assert.equal(isBehindTrade(at(3600, false), T0), false);
  });
  it("slows down when nothing newer comes for a quarter of an hour", () => {
    assert.equal(ask(at(-5), T0, 100, 16 * 60), 60_000);
  });
});

describe("without a trade", () => {
  it("asks a few more times for a copy that is minutes old, then stops", () => {
    assert.equal(ask(at(-600), 0, 1, 0), 8_000);
    assert.equal(ask(at(-600), 0, 3, 24), 8_000);
    assert.equal(ask(at(-600), 0, 4, 32), false);
    assert.equal(ask(at(-30), 0, 1, 0), false);
    assert.equal(ask(undefined, T0, 0, 0), false);
  });
});

it("never goes back to an older copy", () => {
  assert.deepEqual(newerOf(at(0), at(60)), at(60));
  assert.deepEqual(newerOf(at(60), at(0)), at(60));
  assert.deepEqual(newerOf(at(0), undefined), at(0));
});

it(
  "gives up on a request for newer numbers that is never answered, but not on the first read",
  { timeout: 5000 },
  async () => {
    assert.equal(refreshLimit(false), undefined);
    const server = createServer(() => {}).listen(0);
    await new Promise((done) => server.once("listening", done));
    const started = Date.now();
    await assert.rejects(
      fetch(`http://localhost:${server.address().port}`, {
        signal: refreshLimit(true, 200),
      }),
      { name: "TimeoutError" },
    );
    assert.ok(Date.now() - started < 3000);
    server.closeAllConnections();
    server.close();
  },
);
