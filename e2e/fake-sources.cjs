// Preloaded into `next start` by board-outage.test.mjs. Every request the server sends out goes to the test's
// own pretend sources at FAKE_SOURCES, so nothing real is called, and the test can move the server's clock.
const target = process.env.FAKE_SOURCES;
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : (input.url ?? String(input));
  if (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url))
    return realFetch(input, init);
  const body =
    init.body ?? (input.body ? await input.clone().text() : undefined);
  const text =
    body === undefined
      ? ""
      : typeof body === "string"
        ? body
        : Buffer.from(body).toString();
  const source = url.includes("/get-market")
    ? "market"
    : url.includes("/market-chart")
      ? "chart"
      : url.includes("credora")
        ? "credora"
        : text.includes("pools(first")
          ? "pools"
          : text.includes('"eth_call"')
            ? "chain"
            : null;
  if (!source)
    throw new TypeError("fetch failed: the test lets nothing else out");
  return realFetch(`${target}/${source}`, {
    method: init.method ?? input.method ?? "GET",
    body: text || undefined,
    signal: init.signal ?? input.signal,
  });
};

let laterMs = 0;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length) super(...args);
    else super(RealDate.now() + laterMs);
  }
  static now() {
    return RealDate.now() + laterMs;
  }
};
process.on("message", (m) => {
  if (typeof m?.laterS !== "number") return;
  laterMs += m.laterS * 1000;
  process.send({ movedTo: laterMs });
});
