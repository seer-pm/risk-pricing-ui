// node --test (yarn test). Which failures of a source get a second go.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import { readUpstream } from "./readUpstream.ts";

const realFetch = globalThis.fetch;
const realLog = console.error;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realLog;
});

/** The source answers these in turn: a status, or an Error to throw */
const answering = (...answers) => {
  console.error = () => {};
  const source = { calls: 0 };
  globalThis.fetch = async () => {
    const answer = answers[source.calls++];
    if (answer instanceof Error) throw answer;
    return new Response('"read"', { status: answer });
  };
  return source;
};
const read = () => readUpstream("Source", "https://source.test");

it("reads once when the source answers", async () => {
  const source = answering(200);
  assert.equal(await read(), "read");
  assert.equal(source.calls, 1);
});

for (const failure of [429, 500, 503, new TypeError("fetch failed")])
  it(`asks once more after ${failure.message ?? failure}`, async () => {
    const source = answering(failure, 200);
    assert.equal(await read(), "read");
    assert.equal(source.calls, 2);
  });

it("gives up after the second failure, with its reason", async () => {
  const source = answering(500, 503, 200);
  await assert.rejects(read, /Source request failed \(503\)/);
  assert.equal(source.calls, 2);
});

it("does not ask again when the request itself is refused", async () => {
  const source = answering(404, 200);
  await assert.rejects(read, /Source request failed \(404\)/);
  assert.equal(source.calls, 1);
});
