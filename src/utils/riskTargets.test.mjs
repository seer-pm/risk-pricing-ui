// node --test (yarn test). Which way a prediction trades, with the app's own solver and price maths.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computePrices,
  scaleProbsToSurvival,
  solveProbsSync,
  yearlyToQuarterly,
} from "./impliedProbsCore.ts";
import { riskTargets } from "./riskTargets.ts";
import { turnedMessage } from "./tradeDirection.ts";

// The Q3 2026 market on 13 Dec 2026: name, yearly PD, pool fee in hundredths of a bip
// prettier-ignore
const MARKET = [
  ["weETH",0.00091082,1622],["stETH",0.000785574,1609],["ETH+",0.00460514,8659],["bsdETH",0.00620565,1613],
  ["rETH",0.00236604,1610],["pufETH",0.00294474,1612],["PYUSD",0.00062641,100],["RLUSD",0.000493184,1622],
  ["USDC",0.000370021,1622],["USD1",0.00275858,1611],["USDS",0.00479836,1610],["USDT",0.0040304,1622],
  ["BTCB",0.00767689,1611],["solvBTC",0.0227393,1611],["tBTC",0.0026458,1694],["cbBTC",0.000350995,1622],
  ["LBTC",0.0047702,1609],["UBTC",0.0200903,1610],["GACLO-1",0.00767689,1611],["BUIDL-I",0.00166394,1612],
  ["JAAA",0.0032523,1612],["JTRSY",0.00213153,1611],["mF-ONE",0.0192053,1612],["STAC",0.00251392,1612],
  ["RUSD",0.0550897,1612],["USDF",0.158031,1612],["avUSD",0.097094,1612],["NUSD",0.0711534,1612],
  ["iUSD",0.0302313,1613],["satUSD+",0.0243174,1612],["avETH",0.125772,1613],["U",0.0233082,12949],
  ["USDO",0.0207245,1612],
];
const NAMES = MARKET.map(([name]) => name);
const FEES = [...MARKET.map(([, , fee]) => fee / 1e6), 1622 / 1e6];
const BOARD = MARKET.map(([, pd]) => pd);
const USDC = NAMES.indexOf("USDC");

const survival = (probs) => probs.reduce((all, p) => all * (1 - p), 1);
const withOne = (probs, index, value) => probs.with(index, value);

/** The pools as they stand when the market thinks `live` */
const poolsAt = (live) => {
  const { priceY, prices } = computePrices(live.map(yearlyToQuarterly));
  return [...prices, priceY].map((price, i) => ({ price, fee: FEES[i] }));
};
const solve = async (_, prices) => solveProbsSync(prices);

const trade = ({ page = BOARD, live = page, set = {}, from = {}, ...rest }) =>
  riskTargets({
    assets: NAMES.map((name, i) => ({
      outcomeId: name,
      outcome: name,
      probability: page[i],
    })),
    noToAllName: "No To All",
    pools: poolsAt(live),
    predictions: set,
    predictedFrom: from,
    solve,
    ...rest,
  });

/** -1 sells the outcome, 1 buys it, 0 leaves it */
const ways = ({ targets }, live) => {
  const pools = poolsAt(live);
  return targets.map((target, i) =>
    Math.abs(target - pools[i].price) <= pools[i].price * FEES[i]
      ? 0
      : Math.sign(target - pools[i].price),
  );
};
const all = (probs) => Object.fromEntries(NAMES.map((n, i) => [n, probs[i]]));

describe("an old page and a market that has moved", () => {
  const live = withOne(BOARD, USDC, 0.03);

  it("stops 'higher than the market' when it would sell", async () => {
    const r = await trade({ live, set: { USDC: 0.02 } });
    assert.equal(r.kind, "turned");
    assert.deepEqual(
      r.turned.map((t) => t.name),
      ["USDC"],
    );
    // and hands over the live numbers, so the page can show them
    assert.ok(Math.abs(r.live[USDC].probability - 0.03) < 1e-6);
    assert.equal(r.live.length, NAMES.length + 1);
    assert.ok(Math.abs(r.live.at(-1).probability - survival(live)) < 1e-6);
  });

  it("stops a 'No To All' drag that would undo the move", async () => {
    const raised = scaleProbsToSurvival(
      BOARD,
      survival(BOARD.map((p) => p * 1.1)),
    );
    const r = await trade({ live, set: all(raised), from: all(BOARD) });
    assert.equal(r.kind, "turned");
    assert.deepEqual(
      r.turned.map((t) => t.name),
      ["USDC"],
    );
  });

  it("stops 'lower than the market' when it would buy", async () => {
    const r = await trade({ page: live, live: BOARD, set: { USDC: 0.02 } });
    assert.equal(r.kind, "turned");
  });

  it("goes on when the direction still holds, and when the market is already there", async () => {
    const higher = await trade({ live, set: { USDC: 0.05 } });
    assert.equal(ways(higher, live)[USDC], 1);
    const there = await trade({ live, set: { USDC: 0.03 } });
    assert.equal(ways(there, live)[USDC], 0);
  });

  it("stops when the page brought the new number after the estimate was set", async () => {
    const r = await trade({
      page: live,
      live,
      set: { USDC: 0.02 },
      from: { USDC: BOARD[USDC] },
    });
    assert.equal(r.kind, "turned");
    assert.equal(r.turned[0].page, BOARD[USDC]);
  });

  it("lets the second try through, once the reader has seen the new numbers", async () => {
    const first = await trade({
      live,
      set: { USDC: 0.02 },
      from: { USDC: BOARD[USDC] },
    });
    // what usePredictRiskFlow does with a stop: the live numbers on the page, predictedFrom forgotten
    const page = first.live.slice(0, -1).map((o) => o.probability);
    const second = await trade({ page, live, set: { USDC: 0.02 } });
    assert.equal(ways(second, live)[USDC], -1);
  });

  it("never trades an asset back to an old page: an uploaded CSV with one row edited", async () => {
    const r = await trade({
      live,
      set: { ...all(BOARD), RUSD: 0.07 },
      from: all(BOARD),
    });
    assert.equal(ways(r, live)[NAMES.indexOf("RUSD")], 1);
    // the rows left as they were count for nothing
    const alone = await trade({ live, set: { RUSD: 0.07 } });
    assert.deepEqual(r.targets, alone.targets);
  });

  it("stops when several estimates together turn 'No To All'", async () => {
    // page: one up by 1, one down by 0.8, so more risk in all. Live: the second stands far higher
    const a = NAMES.indexOf("UBTC");
    const b = NAMES.indexOf("USDF");
    const r = await trade({
      live: withOne(BOARD, b, 0.25),
      set: { UBTC: BOARD[a] + 0.03, USDF: BOARD[b] - 0.008 },
    });
    assert.equal(r.kind, "turned");
    assert.equal(r.turned[0].name, "No To All");
  });
});

describe("a market that has not moved", () => {
  it("trades every asset the way it was set, small moves and large", async () => {
    let tried = 0;
    for (const [i, name] of NAMES.entries())
      for (const factor of [0, 0.2, 0.5, 0.9, 0.98, 1.02, 1.1, 2, 10, 200]) {
        const value = Math.min(BOARD[i] * factor, 0.95);
        const r = await trade({
          set: { [name]: value },
          from: { [name]: BOARD[i] },
        });
        assert.equal(r.kind, "targets", `${name} x${factor}`);
        assert.equal(
          ways(r, BOARD)[i],
          Math.sign(value - BOARD[i]),
          `${name} x${factor}`,
        );
        assert.equal(r.isMoved.filter(Boolean).length, 1);
        tried++;
      }
    assert.equal(tried, 330);
  });

  it("is not stopped by the small drift of an ordinary few minutes", async () => {
    for (const drift of [0.997, 1.003])
      for (const [i, name] of NAMES.entries())
        for (const factor of [0.9, 0.98, 1.02, 1.1, 3]) {
          const live = BOARD.map((p) => p * drift);
          const value = Math.min(BOARD[i] * factor, 0.95);
          const r = await trade({ live, set: { [name]: value } });
          assert.equal(r.kind, "targets", `${name} x${factor}`);
          assert.equal(ways(r, live)[i], Math.sign(factor - 1));
        }
  });

  it("goes the asked way for 'No To All' drags", async () => {
    for (const target of [0.05, 0.3, 0.44, 0.49, 0.7, 0.95]) {
      const set = all(scaleProbsToSurvival(BOARD, target));
      const r = await trade({ set, from: all(BOARD) });
      assert.equal(r.kind, "targets");
      assert.equal(
        ways(r, BOARD).at(-1),
        Math.sign(target - survival(BOARD)),
        `No To All ${target}`,
      );
    }
  });

  it("takes several predictions in a row, with the earlier estimates left in place", async () => {
    let live = BOARD;
    const set = {};
    for (const [name, value] of [
      ["USDC", 0.03],
      ["weETH", 0.01],
      ["USDC", 0.02],
      ["USDF", 0.1],
    ]) {
      const i = NAMES.indexOf(name);
      set[name] = value;
      const r = await trade({
        page: live,
        live,
        set,
        from: { [name]: live[i] },
      });
      assert.equal(r.kind, "targets");
      assert.equal(ways(r, live)[i], Math.sign(value - live[i]));
      live = withOne(live, i, value);
    }
  });

  it("trades nothing when nothing was set", async () => {
    const r = await trade({});
    assert.ok(ways(r, BOARD).every((way) => way === 0));
  });
});

it("refuses to price a trade from the page when the pools make no sense", async () => {
  for (const broken of [
    async () => ({ probs: BOARD, maxErr: 1e-3 }),
    async () => ({ probs: BOARD, maxErr: NaN }),
    async () => {
      throw new Error("solver");
    },
  ])
    await assert.rejects(
      trade({ set: { USDC: 0.02 }, solve: broken }),
      /Nothing was traded/,
    );
});

it("says trading is paused, not to try again, when one price is out of line", async () => {
  const pools = poolsAt(BOARD);
  pools[USDC] = { ...pools[USDC], price: 0.95 };
  const solved = await solve(
    0,
    pools.slice(0, -1).map((p) => p.price),
  );
  assert.ok(!(solved.maxErr < 1e-8), "the real solver refuses these prices");
  await assert.rejects(trade({ set: { rETH: 0.02 }, pools }), (e) => {
    assert.match(e.message, /The price of USDC is out of line/);
    assert.doesNotMatch(e.message, /try again/);
    return true;
  });
});

it("says what changed", () => {
  const t = { name: "USDC", page: 0.0004, live: 0.03, prediction: 0.02 };
  const text = turnedMessage(
    [t, { ...t, prediction: undefined }, t, t],
    (p) => `${(p * 100).toFixed(2)}%`,
  );
  assert.match(
    text,
    /USDC is now at 3\.00%, not 0\.04%: your 2\.00% would lower its risk, not raise it\./,
  );
  assert.match(text, /nothing was traded/);
  assert.match(text, /1 more/);
});
