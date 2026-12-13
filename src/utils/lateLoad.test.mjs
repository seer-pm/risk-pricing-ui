// node --test (yarn test). Parts of a page that arrive late, or don't.
import assert from "node:assert/strict";
import { it } from "node:test";

import { connectAfterLoad, partOr, retryWait } from "./lateLoad.ts";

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
  const state = {
    isConnected: false,
    status: "disconnected",
    restored: false,
    gaveUp: false,
  };
  // the code has just loaded: "disconnected" only means nobody has looked yet
  assert.equal(connectAfterLoad(state), "wait");
  for (const status of ["connecting", "reconnecting"])
    assert.equal(
      connectAfterLoad({ ...state, restored: true, status }),
      "wait",
    );
  assert.equal(connectAfterLoad({ ...state, restored: true }), "open");
  assert.equal(
    connectAfterLoad({ ...state, status: "connecting", gaveUp: true }),
    "open",
  );
  assert.equal(
    connectAfterLoad({
      ...state,
      isConnected: true,
      status: "connected",
      gaveUp: true,
    }),
    "nothing to do",
  );
});
