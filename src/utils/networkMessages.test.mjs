// node --test (yarn test). What a reader is told when a wallet does not switch, and that nothing is sent
// without asking for the switch.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";

import {
  SWITCH_REFUSED,
  SWITCH_UNABLE,
  SWITCH_WAITING,
  switchProblem,
} from "./networkMessages.ts";

const error = (message, code, cause) =>
  Object.assign(new Error(message), { code, cause });

it("tells a refusal from a wallet that can't", () => {
  const refused = error("User rejected the request.", 4001);
  assert.equal(switchProblem(refused), SWITCH_REFUSED);
  assert.equal(
    switchProblem(error("User rejected", 4001, refused)),
    SWITCH_REFUSED,
  );
  // some phone wallets use their own code
  assert.equal(
    switchProblem(error("User rejected.", 4001, error("User denied", 5000))),
    SWITCH_REFUSED,
  );
  // wagmi's wrapper says "rejected", the wallet itself said it can't add a network
  for (const inner of [
    error("the method wallet_addEthereumChain is not supported", -32601),
    error("Unrecognized chain ID", 4902),
  ])
    assert.equal(
      switchProblem(error("User rejected the request.", 4001, inner)),
      SWITCH_UNABLE,
    );
  for (const odd of [undefined, null, "text", {}])
    assert.equal(switchProblem(odd), SWITCH_UNABLE);
});

it("says so when the wallet still shows an earlier request", () => {
  assert.equal(
    switchProblem(
      error("Switching failed", undefined, error("Already pending", -32002)),
    ),
    SWITCH_WAITING,
  );
});

it("sends and signs through onGnosis only, and reads balances from a named network", () => {
  const src = new URL("../", import.meta.url);
  const files = readdirSync(src, { recursive: true })
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => /\.tsx?$/.test(f) && f !== "generated.ts");
  let senders = 0;
  for (const f of files) {
    const text = readFileSync(new URL(f, src), "utf8");
    if (/\b(writeContract|signMessage)\(config,/.test(text)) {
      senders++;
      assert.match(
        text,
        /import \{ (writeContract|signMessage) \} from "(@\/utils|\.\.)\/onGnosis"/,
        f,
      );
    }
    // wagmi reads from the wallet's network unless it is told which
    for (const [call] of text.matchAll(
      /\b(useBalance|getBalance|getBytecode|useReadSDai\w+|useReadGnosisRouter\w+)\((config, )?\{[^}]*\}/g,
    ))
      assert.match(call, /chainId: DEFAULT_CHAIN\.id/, `${f}: ${call}`);
  }
  assert.equal(senders, 14);
});
