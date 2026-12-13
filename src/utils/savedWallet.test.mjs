// node --test (yarn test). Reading the account in wagmi's cookie without wagmi.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SAVED_WALLET_SCRIPT } from "./savedWallet.ts";

const ADDRESS = "0x1234567890abcdef1234567890ABCDEF12345678";
const cookie = (state) =>
  `theme=dark; wagmi.store=${JSON.stringify({ state, version: 2 })}; other=1`;
const connected = cookie({
  connections: {
    __type: "Map",
    value: [
      ["uid0", { accounts: ["0x" + "0".repeat(40)], chainId: 1 }],
      ["uid1", { accounts: [ADDRESS], chainId: 100, connector: {} }],
    ],
  },
  chainId: 100,
  current: "uid1",
});
const disconnected = cookie({
  connections: { __type: "Map", value: [] },
  chainId: 100,
  current: null,
});

const runHeadScript = (value) => {
  const attributes = {};
  const document = {
    cookie: value,
    documentElement: { setAttribute: (k, v) => (attributes[k] = v) },
  };
  new Function("document", SAVED_WALLET_SCRIPT)(document);
  return attributes;
};

describe("the saved wallet", () => {
  it("is the current connection's account", () => {
    assert.deepEqual(runHeadScript(connected), { "data-wallet": ADDRESS });
  });
  it("is nothing without a cookie, after a disconnect, or when the cookie is broken", () => {
    const none = [
      "",
      "a=1",
      disconnected,
      "wagmi.store={oops",
      "wagmi.store=null",
    ];
    for (const c of none) assert.deepEqual(runHeadScript(c), {});
  });
  it("never passes on something that is not an address", () => {
    assert.deepEqual(
      runHeadScript(connected.replace(ADDRESS, "<img src=x>")),
      {},
    );
  });
});
