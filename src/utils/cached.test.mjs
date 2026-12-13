// node --test (yarn test). One read for everyone who asks while it runs.
import assert from "node:assert/strict";
import { it } from "node:test";

import { cached } from "./cached.ts";

const counter = (answer) => {
  const read = async () => {
    read.calls++;
    await new Promise((r) => setTimeout(r, 20));
    return answer(read.calls);
  };
  read.calls = 0;
  return read;
};
const ask = (cache, read, keep) => cached(cache, "k", 60_000, read, keep);

it("shares a read that is running, and keeps its answer", async () => {
  const cache = new Map();
  const read = counter((n) => n);
  const answers = await Promise.all(
    Array.from({ length: 20 }, () => ask(cache, read)),
  );
  assert.deepEqual(new Set(answers), new Set([1]));
  assert.equal(await ask(cache, read), 1);
  assert.equal(read.calls, 1);
});

it("keeps neither a failure nor an answer with a part missing", async () => {
  const cache = new Map();
  const failing = counter(() => {
    throw new Error("down");
  });
  await assert.rejects(ask(cache, failing));
  await assert.rejects(ask(cache, failing));
  assert.equal(failing.calls, 2);

  const partial = counter((n) => ({ whole: n > 1 }));
  const whole = (v) => v.whole;
  assert.equal((await ask(cache, partial, whole)).whole, false);
  assert.equal((await ask(cache, partial, whole)).whole, true);
  assert.equal((await ask(cache, partial, whole)).whole, true);
  assert.equal(partial.calls, 2);
});
