// What /api/board answers when a source it reads fails: 429, 500, 503, no answer, a lost connection. With and
// without an earlier good answer. Runs the built server on this PC against pretend sources; nothing real is
// called. About a minute, most of it waiting out the time limits.
//
//   yarn build && node --test e2e/board-outage.test.mjs
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import {
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionResult,
  multicall3Abi,
  toFunctionSelector,
} from "viem";

const root = fileURLToPath(new URL("..", import.meta.url));
const fixture = (name) =>
  readFileSync(
    new URL(`./fixtures/board/${name}.json`, import.meta.url),
    "utf8",
  );
const market = JSON.parse(fixture("market"));
const chart = fixture("chart");
const assetCount = market.wrappedTokens.length - 2;

/** How one of the chain's reads is answered */
const chainAnswer = ({ id, params }) => {
  const data = params[0].data;
  let result;
  if (
    data.startsWith(toFunctionSelector("aggregate3((address,bool,bytes)[])"))
  ) {
    const calls = decodeFunctionData({ abi: multicall3Abi, data }).args[0];
    const word = (type, value) => encodeAbiParameters([{ type }], [value]);
    result = encodeFunctionResult({
      abi: multicall3Abi,
      functionName: "aggregate3",
      result: calls.map((call) => ({
        success: true,
        returnData:
          call.callData === toFunctionSelector("decimals()")
            ? word("uint8", 18)
            : word("string", "TOKEN"),
      })),
    });
  } else
    result = encodeAbiParameters(
      [{ type: "bool[]" }],
      [market.wrappedTokens.map(() => false)],
    );
  return JSON.stringify({ jsonrpc: "2.0", id, result });
};

const answers = {
  market: () => JSON.stringify(market),
  chart: () => chart,
  credora: () =>
    JSON.stringify({
      data: {
        ratings: {
          items: [
            {
              name: market.outcomes[0],
              address: "0x0",
              ratingType: "asset",
              Metrics: { rating: "A" },
              riskProfiles: [],
            },
          ],
        },
      },
    }),
  pools: (body) =>
    JSON.stringify({
      data: {
        pools: JSON.parse(body).variables.ids.map((id) => ({
          id,
          sqrtPrice: JSON.parse(chart)
            .flat()
            .find((p) => p.pool.id.toLowerCase() === id).sqrtPrice,
        })),
      },
    }),
  chain: (body) => chainAnswer(JSON.parse(body)),
};

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

/** A built server with its own pretend sources */
const startSite = async () => {
  /** source -> how it fails: 429, 500, 503, "timeout" or "drop"; `once` fails the next request only */
  const failing = new Map();
  const asked = new Set();
  const sources = createServer((req, res) => {
    let body = "";
    req.on("data", (part) => (body += part));
    req.on("end", () => {
      const source = req.url.slice(1);
      asked.add(source);
      // The two chain reads are told apart by what they ask
      const name =
        source !== "chain"
          ? source
          : body.includes(
                toFunctionSelector("aggregate3((address,bool,bytes)[])").slice(
                  2,
                ),
              )
            ? "tokens"
            : "winning";
      const fail = failing.get(name);
      if (fail?.once) failing.delete(name);
      if (!fail)
        return res
          .writeHead(200, { "Content-Type": "application/json" })
          .end(answers[source](body));
      if (fail.how === "drop") return req.socket.destroy();
      if (fail.how === "timeout") return;
      res.writeHead(fail.how).end("busy");
    });
  });
  await new Promise((resolve) => sources.listen(0, "127.0.0.1", resolve));

  const port = await freePort();
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_OPTIONS: `--require ${JSON.stringify(fileURLToPath(new URL("./fake-sources.cjs", import.meta.url)).replaceAll("\\", "/"))}`,
        FAKE_SOURCES: `http://127.0.0.1:${sources.address().port}`,
        // never the real one: the pretend Credora takes any
        CREDORA_API: "test",
      },
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    },
  );
  const url = `http://localhost:${port}`;
  for (let i = 0; ; i++) {
    try {
      await fetch(`${url}/quarters`);
      break;
    } catch (e) {
      if (i === 100) throw e;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  const later = (laterS) =>
    new Promise((resolve) => {
      const moved = (m) => {
        if (m?.movedTo === undefined) return;
        server.off("message", moved);
        resolve();
      };
      server.on("message", moved);
      server.send({ laterS });
    });
  const board = async () => {
    const started = performance.now();
    const res = await fetch(`${url}/api/board`, {
      signal: AbortSignal.timeout(20_000),
    });
    const body = await res.json();
    return {
      status: res.status,
      body,
      cdn: res.headers.get("netlify-cdn-cache-control"),
      ms: performance.now() - started,
    };
  };
  return {
    asked,
    board,
    later,
    fail: (name, how, once = false) => failing.set(name, { how, once }),
    mend: () => failing.clear(),
    stop: () => {
      server.kill();
      sources.closeAllConnections();
      sources.close();
    },
  };
};

/** Past the minute the server keeps a read for */
const NEXT_READ = 61;
const FAILURES = [429, 500, 503, "timeout", "drop"];

assert.ok(
  existsSync(`${root}/.next/BUILD_ID`),
  "Build the app first: yarn build",
);

describe("/api/board when a source fails", { concurrency: true }, () => {
  describe(
    "the market and its price history, without which there is nothing to show",
    { concurrency: 1 },
    () => {
      let site;
      before(async () => (site = await startSite()));
      after(() => site?.stop());

      // First, while this server has never read anything
      for (const source of ["market", "chart"])
        for (const how of FAILURES)
          it(`${source} ${how}, no earlier answer: a clean error, in time`, async () => {
            site.mend();
            // past a read an earlier case may have left hanging
            await site.later(NEXT_READ);
            site.fail(source, how);
            const { status, body, cdn, ms } = await site.board();
            assert.equal(status, 502);
            assert.equal(body.error, "Market data unavailable");
            assert.equal(cdn, null, "an error is never cached");
            assert.ok(ms < 15_000, `answered after ${Math.round(ms)} ms`);
          });

      for (const source of ["market", "chart"])
        for (const how of FAILURES)
          it(`${source} ${how} once: read again, a new answer`, async () => {
            site.mend();
            await site.later(NEXT_READ);
            const good = await site.board();
            await site.later(NEXT_READ);
            site.fail(source, how, true);
            const { status, body } = await site.board();
            assert.equal(status, 200);
            assert.ok(
              Date.parse(body.readAt) > Date.parse(good.body.readAt),
              "a new answer, not the earlier one",
            );
          });

      for (const source of ["market", "chart"])
        for (const how of FAILURES)
          it(`${source} ${how}, with an earlier answer: that one, with its own time`, async () => {
            site.mend();
            await site.later(NEXT_READ);
            const good = await site.board();
            assert.equal(good.status, 200);
            await site.later(NEXT_READ);
            site.fail(source, how);
            const { status, body, cdn } = await site.board();
            assert.equal(status, 200);
            assert.equal(body.readAt, good.body.readAt);
            assert.deepEqual(body.outcomes, good.body.outcomes);
            assert.match(
              cdn,
              /s-maxage=30, stale-while-revalidate=0$/,
              "kept briefly, then asked again",
            );
          });

      it("a failure that stays is an error once the earlier answer is 15 minutes old", async () => {
        site.mend();
        await site.later(NEXT_READ);
        assert.equal((await site.board()).status, 200);
        site.fail("chart", 503);
        await site.later(880);
        const nearly = await site.board();
        assert.equal(nearly.status, 200);
        const left = Number(nearly.cdn.match(/s-maxage=(\d+)/)[1]);
        assert.ok(
          left <= 20,
          `the CDN may keep it past 15 minutes: ${left} s more`,
        );
        await site.later(30);
        assert.equal((await site.board()).status, 502);
      });
    },
  );

  describe("the parts the pages can do without", { concurrency: 1 }, () => {
    let site;
    before(async () => (site = await startSite()));
    after(() => site?.stop());

    const missing = {
      pools: (body) => body.livePrices === false,
      credora: (body) => body.credora === null,
      tokens: (body) =>
        body.outcomes[0].symbol ===
        market.outcomes[0].slice(0, 11).toUpperCase(),
      winning: (body) => body.winningOutcomes === null,
    };
    // Tokens first: once read they are kept for as long as the server lives, so "no earlier answer" comes first
    for (const source of ["tokens", "pools", "credora", "winning"])
      for (const earlier of [false, true])
        for (const how of FAILURES)
          it(`${source} ${how}, ${earlier ? "with" : "no"} earlier answer: the prices still come`, async (t) => {
            site.mend();
            await site.later(NEXT_READ);
            if (earlier) assert.equal((await site.board()).status, 200);
            await site.later(NEXT_READ);
            site.fail(source, how);
            const { status, body, ms } = await site.board();
            assert.equal(status, 200);
            assert.equal(body.outcomes.length, assetCount + 2);
            assert.ok(ms < 15_000, `answered after ${Math.round(ms)} ms`);
            // a build made without a subgraph address never asks it
            if (source === "pools" && !site.asked.has("pools"))
              return t.diagnostic("this build asks no pools");
            // token names, once read, are kept
            if (source !== "tokens" || !earlier)
              assert.ok(
                missing[source](body),
                `${source} is marked as missing`,
              );
          });
  });
});
