// node --test (yarn test). The network Reown remembers between visits.
import assert from "node:assert/strict";
import { it } from "node:test";

import { forgetOtherNetwork } from "./savedNetwork.ts";

const KEY = "@appkit/active_caip_network_id";
const GNOSIS = "eip155:100";
const storageWith = (value) => {
  const data = new Map(value ? [[KEY, value]] : []);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
};

it("leaves Gnosis, and a first visit, alone", () => {
  for (const value of [GNOSIS, undefined]) {
    const s = storageWith(value);
    forgetOtherNetwork(GNOSIS, () => s);
    assert.equal(s.data.get(KEY), value);
  }
});

it("forgets another network", () => {
  const s = storageWith("eip155:1");
  forgetOtherNetwork(GNOSIS, () => s);
  assert.equal(s.data.get(KEY), GNOSIS);
});

it("does nothing where there is no storage", () => {
  forgetOtherNetwork(GNOSIS, () => {
    throw new Error("blocked");
  });
});
