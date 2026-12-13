// node --test (yarn test). The names and picture files behind the asset pages' share previews.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { describe, it } from "node:test";

import { assetPictureFile, findRiskAsset, RISK_ASSETS } from "./riskAssets.ts";

describe("risk assets", () => {
  it("finds an asset whatever the case, and nothing for other names", () => {
    assert.equal(findRiskAsset("WEETH"), "weETH");
    assert.equal(findRiskAsset(" eth+ "), "ETH+");
    assert.equal(findRiskAsset("free money at evil.example"), undefined);
    assert.equal(findRiskAsset(""), undefined);
  });
  it("gives every asset its own picture file, safe in a URL", () => {
    const files = RISK_ASSETS.map(assetPictureFile);
    assert.equal(new Set(files).size, RISK_ASSETS.length);
    for (const f of files) assert.match(f, /^[a-z0-9-]+\.jpg$/);
    assert.equal(assetPictureFile("satUSD+"), "satusd-plus-v1.jpg");
  });
  it("has every asset's picture drawn, and no leftover", () => {
    const drawn = readdirSync(new URL("../../public/og/", import.meta.url));
    assert.deepEqual(drawn.sort(), RISK_ASSETS.map(assetPictureFile).sort());
  });
});
