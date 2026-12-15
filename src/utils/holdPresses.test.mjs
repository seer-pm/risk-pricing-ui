// node --test (yarn test). The moment after "Switch to Gnosis" in which the page takes no press, so the second
// press of a double click can't land on what took the button's place.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";

import { createPressHold, SETTLE_MS } from "./holdPresses.ts";

const GNOSIS = 100;
const BASE = 8453;

// A page: the press goes through window first (the hold's capture listeners), and reaches what the page does
// with it (React's listener on its root, further down) only if nothing stopped it there
const page = () => {
  const target = new EventTarget();
  const pressed = { click: 0, submit: 0 };
  const timers = new Set();
  const clock = {
    now: 0,
    advance(ms) {
      this.now += ms;
      for (const t of [...timers])
        if (t.at <= this.now) {
          timers.delete(t);
          t.run();
        }
    },
  };
  const hold = createPressHold({
    gnosis: GNOSIS,
    target,
    setTimer: (run, ms) => {
      const t = { run, at: clock.now + ms };
      timers.add(t);
      return t;
    },
    clearTimer: (t) => timers.delete(t),
  });
  const press = (type = "click") => {
    const event = new Event(type, { cancelable: true });
    target.dispatchEvent(event);
    // held: it goes no further, and the browser does nothing with it either (a form is not sent)
    assert.equal(event.cancelBubble, event.defaultPrevented);
    if (event.cancelBubble) return false;
    pressed[type]++;
    return true;
  };
  return { hold, press, pressed, clock, timers };
};

describe("after a switch to Gnosis", () => {
  let p;
  beforeEach(() => {
    p = page();
  });

  it("takes no press or Enter for 600 ms, then takes them again", () => {
    assert.equal(SETTLE_MS, 600);
    p.hold(GNOSIS, BASE);
    // the second press of a double click, about 130 ms later, and Enter in a field (a click on the submit
    // button, or the form's submit)
    p.clock.advance(130);
    assert.equal(p.press(), false);
    assert.equal(p.press("submit"), false);
    p.clock.advance(450);
    assert.equal(p.press(), false);
    assert.deepEqual(p.pressed, { click: 0, submit: 0 });

    p.clock.advance(20);
    assert.equal(p.press(), true);
    assert.equal(p.press("submit"), true);
    assert.deepEqual(p.pressed, { click: 1, submit: 1 });
    assert.equal(p.timers.size, 0);
  });

  it("starts over on a second switch, and lets go only once", () => {
    p.hold(GNOSIS, BASE);
    p.clock.advance(400);
    p.hold(BASE, GNOSIS);
    p.hold(GNOSIS, BASE);
    p.clock.advance(400);
    assert.equal(p.press(), false);
    assert.equal(p.timers.size, 1);
    p.clock.advance(200);
    assert.equal(p.press(), true);
  });
});

it("takes a press at once when the wallet was on Gnosis all along, connects there, or leaves it", () => {
  const p = page();
  for (const [now, before] of [
    [GNOSIS, GNOSIS],
    [GNOSIS, undefined],
    [BASE, GNOSIS],
    [BASE, undefined],
    [undefined, GNOSIS],
    [1, BASE],
  ]) {
    p.hold(now, before);
    assert.equal(p.press(), true, `${before} → ${now}`);
  }
  assert.equal(p.timers.size, 0);
});

it("is fed by the one wagmi config, for the whole page, before a session comes back", () => {
  // Every wallet part (wallet button, trade card, Predict, email dialog) starts the wallet through this
  const text = readFileSync(
    new URL("../context/Web3Context.tsx", import.meta.url),
    "utf8",
  );
  const start = text.slice(text.indexOf("export const startWallet"));
  assert.match(
    start,
    /if \(started \|\| typeof window === "undefined"\) return;\s+started = true;[\s\S]*createPressHold\(\{ gnosis: gnosis\.id, target: window \}\);\s+watchAccount\(config, \{\s+onChange: \(now, before\) => holdPresses\(now\.chainId, before\.chainId\),\s+\}\);\s+const \{ onMount \} = hydrate\(/,
  );
  assert.equal(text.match(/createPressHold\(/g).length, 1);
});
