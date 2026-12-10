import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  previousMarketOf,
  REPLACED_RISK_PRICING_MARKETS,
} from "./replacedMarkets.ts";

// markets.ts pulls in the app; its default market id is read from the source instead
const DEFAULT_ID = /RISK_PRICING_MARKET_ID =\s*"(0x[0-9a-fA-F]{40})"/.exec(
  readFileSync(new URL("./markets.ts", import.meta.url), "utf8"),
)[1];

describe("previousMarketOf (design item 12)", () => {
  it("finds the 24-asset Q3 market the default market replaced", () => {
    const prev = previousMarketOf(DEFAULT_ID);
    assert.equal(prev?.assets, 24);
    assert.equal(prev?.quarter, "2026-Q3");
  });
  it("ignores the case of the address", () => {
    assert.ok(previousMarketOf(DEFAULT_ID.toLowerCase()));
  });
  it("is undefined for a market that replaced none", () => {
    assert.equal(
      previousMarketOf("0x0000000000000000000000000000000000000001"),
      undefined,
    );
  });
  it("takes the latest when a market replaced several", () => {
    const list = [
      ...REPLACED_RISK_PRICING_MARKETS,
      { id: "0x2", quarter: "2026-Q3", assets: 30, replacedBy: DEFAULT_ID },
    ];
    assert.equal(previousMarketOf(DEFAULT_ID, list)?.assets, 30);
  });
});
