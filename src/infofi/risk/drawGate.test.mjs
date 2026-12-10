// node --test (yarn test). The risk pages' draw gate, and the renderers' slot for the resolved banner.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { modelSignature, readyToDraw } from "./drawGate.ts";
import { mountRiskline } from "./riskline.js";

const settled = {
  hasModel: true,
  solver: "done",
  credoraLoading: false,
  historyLoading: false,
  resolutionLoading: false,
};

describe("readyToDraw", () => {
  it("draws once every source has settled", () => {
    assert.equal(readyToDraw(settled), true);
  });
  it("waits for the on-chain resolution read (R1)", () => {
    assert.equal(readyToDraw({ ...settled, resolutionLoading: true }), false);
  });
  it("waits for the model, the solver, Credora and the history", () => {
    assert.equal(readyToDraw({ ...settled, hasModel: false }), false);
    assert.equal(readyToDraw({ ...settled, solver: "pending" }), false);
    assert.equal(readyToDraw({ ...settled, credoraLoading: true }), false);
    assert.equal(readyToDraw({ ...settled, historyLoading: true }), false);
  });
});

/* Just enough of the browser and of ui.js (window.SeerUI) for riskline.js to draw a page into a string */
const fakeBrowser = () => {
  const doc = {
    title: "",
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const str = (v) => String(v ?? "");
  const SeerUI = {
    esc: (s) =>
      str(s).replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      ),
    icon: () => "<svg></svg>",
    init() {},
    reducedMotion: () => true,
    toast() {},
    fmt: {
      date: (iso) => new Date(iso).toISOString().slice(0, 10),
      pct: (v) => `${(v * 100).toFixed(2)}%`,
      num: (v, d = 2) => Number(v).toFixed(d),
      usd: (v) => `$${v}`,
      price: (v) => str(v),
      address: (a) => str(a).slice(0, 6),
      countdown: (ms) => (ms <= 0 ? "Ended" : `${Math.floor(ms / 864e5)}d`),
    },
  };
  globalThis.document = doc;
  globalThis.window = {
    SeerUI,
    Infofi: {},
    location: { hash: "", search: "", pathname: "/quarters" },
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }),
    addEventListener() {},
    removeEventListener() {},
  };
};

const model = ({ resolved }) => ({
  assets: [
    {
      index: 0,
      name: "USDT",
      category: "usd",
      price: 0.003,
      pdYearly: 0.012,
      pdQuarterly: 0.003,
      credora: { rating: "A" },
    },
    {
      index: 1,
      name: "stETH",
      category: "eth",
      price: 0.001,
      pdYearly: 0.004,
      pdQuarterly: 0.001,
    },
  ],
  noToAll: {
    price: 0.98,
    probabilityYearly: 0.98,
    probabilityQuarterly: 0.995,
    pdAnyYearly: 0.02,
  },
  history: {
    from: undefined,
    to: undefined,
    times: [],
    noToAllYearly: [],
    pdYearlyByAsset: {},
  },
  meta: {
    zones: [
      { id: "low", label: "LOW", fromPct: 0, toPct: 2 },
      { id: "moderate", label: "MODERATE", fromPct: 2, toPct: 5 },
      { id: "high", label: "HIGH", fromPct: 5, toPct: 10 },
      { id: "critical", label: "CRITICAL", fromPct: 10, toPct: 100 },
    ],
    categories: [
      { id: "eth", label: "ETH based" },
      { id: "usd", label: "USD based" },
    ],
    pricesAsOf: "2026-09-30T20:00:00.000Z",
    readAt: "2026-12-10T10:00:00.000Z",
  },
  market: {
    outcomeCount: 4,
    collateral: { symbol: "sDAI" },
    chain: "Gnosis",
    uiQuestion: "What is the yearly PD?",
    activity: {},
  },
  period: {
    quarter: "2026-Q3",
    quarterStart: "2026-07-01T00:00:00.000Z",
    marketOpened: "2026-07-02T00:00:00.000Z",
    lastTrade: "2026-09-30T20:00:00.000Z",
    tradingEnds: "2026-09-30T23:59:59.000Z",
    ended: true,
    resolved,
    nextQuarter: {
      quarter: "2026-Q4",
      label: "Q4 2026",
      status: "Coming soon",
    },
    defaultDefinition: {
      intro: "Default includes:",
      rules: [],
      window: "Only Q3.",
    },
  },
});

const draw = (page, R) => {
  const main = { innerHTML: "" };
  const dispose = mountRiskline(R, {
    page,
    main,
    param: (k) => (k === "q" ? R.period.quarter : null),
    snapshotLabel: "Read 10 Dec, 10:00 UTC",
    links: {
      definition: "/quarters#default",
      pricing: "/guide/advanced",
      how: "/guide/beginner",
      dev: "/api",
      market: "https://app.seer.pm",
    },
  });
  return { html: main.innerHTML, dispose };
};

describe("the resolved banner's slot on /quarters (R1)", () => {
  let dispose = () => {};
  afterEach(() => dispose());

  for (const resolved of [false, true]) {
    it(`is drawn when the model says resolved=${resolved}`, () => {
      fakeBrowser();
      const out = draw("quarter", model({ resolved }));
      dispose = out.dispose;
      // Drawn either way: when the resolution read lands after the drawing, React still has a place for it
      assert.match(out.html, /<div data-rl-slot="hero"><\/div>/);
    });
  }
});

describe("the previous market's line on /quarters (design item 12)", () => {
  let dispose = () => {};
  afterEach(() => dispose());

  it("names the replaced market when there is one", () => {
    fakeBrowser();
    const R = model({ resolved: false });
    R.market.previousMarket = { assets: 24 };
    R.period.marketOpened = "2026-08-12T10:00:00.000Z";
    const out = draw("quarter", R);
    dispose = out.dispose;
    // The fake SeerUI formats dates as ISO days; the page shows "12 Aug 2026"
    assert.match(
      out.html,
      /<p class="rp-prev">Replaced an earlier 24-asset Q3 2026 market on 2026-08-12\.<\/p>/,
    );
  });
  it("is left out when the market replaced none", () => {
    fakeBrowser();
    const out = draw("quarter", model({ resolved: false }));
    dispose = out.dispose;
    assert.doesNotMatch(out.html, /rp-prev/);
  });
});

describe("modelSignature (R4: when to offer new prices)", () => {
  const base = model({ resolved: false });
  it("is the same for a refetch with the same numbers", () => {
    const again = structuredClone(base);
    assert.equal(modelSignature(again), modelSignature(base));
  });
  it("changes when a PD moves", () => {
    const moved = structuredClone(base);
    moved.assets[0].pdYearly = 0.013;
    assert.notEqual(modelSignature(moved), modelSignature(base));
  });
  it("changes when the market resolves or Credora comes back", () => {
    const resolved = structuredClone(base);
    resolved.period.resolved = true;
    assert.notEqual(modelSignature(resolved), modelSignature(base));
    const failed = structuredClone(base);
    failed.meta.credoraFailed = true;
    const back = structuredClone(base);
    back.meta.credoraFetchedAt = "2026-12-10T10:05:00.000Z";
    assert.notEqual(modelSignature(failed), modelSignature(back));
  });
  it("is empty without a model", () => {
    assert.equal(modelSignature(undefined), "");
  });
});
