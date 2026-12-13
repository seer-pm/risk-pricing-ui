// node --test (yarn test). The price feed, and the pools it can lag behind.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assertWholeFeed, withLivePrices } from "./livePrices.ts";

const point = (id, sqrtPrice, periodStartUnix = 100) => ({
  pool: { id },
  sqrtPrice,
  periodStartUnix,
});

describe("a feed that is not whole", () => {
  const one = [point("0xa", "1")];
  it("is refused when it is empty, short, long, or not a list", () => {
    for (const bad of [
      [],
      [one],
      [one, one],
      [one, one, one, one],
      [[], [], []],
      {},
      null,
    ])
      assert.throws(() => assertWholeFeed(bad, 3), /incomplete/);
  });
  it("is fine with single empty pools: 'Invalid' always is one", () => {
    assertWholeFeed([one, one, []], 3);
    assertWholeFeed([one, [], []], 3);
  });
});

describe("the pools' own prices", () => {
  const feed = [[point("0xa", "1000000")], [point("0xb", "1000000")], []];
  it("are added where a trade moved the pool after the feed's last point", () => {
    const live = new Map([
      ["0xa", "1100000"],
      ["0xb", "1000050"],
    ]);
    const out = withLivePrices(feed, live, 500);
    assert.deepEqual(out[0].at(-1), point("0xa", "1100000", 500));
    assert.equal(out[0].length, 2);
    // 0.01% is the feed's rounding
    assert.equal(out[1], feed[1]);
    assert.deepEqual(out[2], []);
    assert.equal(feed[0].length, 1);
  });
  it("leave a pool they don't know alone", () => {
    assert.deepEqual(withLivePrices(feed, new Map(), 500), feed);
  });
});
