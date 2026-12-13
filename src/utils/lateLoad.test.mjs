// node --test (yarn test). Parts of a page that arrive late, or don't.
import assert from "node:assert/strict";
import { it } from "node:test";

import { connectAfterPress, partOr, retryWait } from "./lateLoad.ts";

it("a part that can't be downloaded shows its stand-in instead of throwing", async () => {
  assert.equal(
    await partOr(Promise.resolve({ default: "part" }), "instead"),
    "part",
  );
  assert.equal(
    await partOr(Promise.reject(new Error("404")), "instead"),
    "instead",
  );
});

it("waits longer after each failed download, up to five minutes", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 50].map(retryWait),
    [1_500, 6_000, 24_000, 96_000, 300_000, 300_000],
  );
});

it("opens the connect window only when no wallet is coming back", () => {
  const first = {
    expected: false,
    isConnected: false,
    status: "disconnected",
    restored: false,
    gaveUp: false,
  };
  // a first visit opens at once, whatever is still starting
  assert.equal(connectAfterPress(first), "open");
  assert.equal(connectAfterPress({ ...first, status: "connecting" }), "open");

  const back = { ...first, expected: true };
  // "disconnected" only means that nobody has looked yet
  assert.equal(connectAfterPress(back), "wait");
  for (const status of ["connecting", "reconnecting"])
    assert.equal(
      connectAfterPress({ ...back, restored: true, status }),
      "wait",
    );
  // looked, and it isn't coming: the wallet is locked, or forgot the site
  assert.equal(connectAfterPress({ ...back, restored: true }), "open");
  assert.equal(connectAfterPress({ ...back, gaveUp: true }), "open");
  assert.equal(
    connectAfterPress({ ...back, isConnected: true, gaveUp: true }),
    "nothing to do",
  );
});
