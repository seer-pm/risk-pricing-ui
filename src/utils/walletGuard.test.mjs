// node --test (yarn test). What is checked before a wallet is asked to send or sign, what a reader is told when
// that stops it, and that no code goes around it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ESLint } from "eslint";

import {
  AccountChangedError,
  createWalletGuard,
  DISCONNECTED,
  nextStep,
  STILL_CONNECTING,
  SWITCH_REFUSED,
  SWITCH_SILENT,
  SWITCH_UNABLE,
  SWITCH_WAITING,
  switchProblem,
  WALLET_SILENT,
} from "./walletGuard.ts";

const src = new URL("../", import.meta.url);
const sources = () =>
  readdirSync(src, { recursive: true })
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => /\.tsx?$/.test(f) && f !== "generated.ts");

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

const A = "0xAAAAaaaaAAAAaaaaAAAAaaaaAAAAaaaaAAAAaaaa";
const B = "0xbbbbBBBBbbbbBBBBbbbbBBBBbbbbBBBBbbbbBBBB";
const forever = () => new Promise(() => {});

describe("the check before something is sent", () => {
  /** A pretend wallet on Gnosis (100) with account A. `onSwitch` is what it does when asked to switch. */
  const setUp = ({ onSwitch, ...start } = {}) => {
    const wallet = {
      isConnected: true,
      addresses: [A],
      chainId: 100,
      connector: { getChainId: async () => wallet.chainId },
      ...start,
    };
    const listeners = new Set();
    const change = (to) => {
      Object.assign(wallet, to);
      for (const tell of listeners) tell(wallet);
    };
    let asked = 0;
    const guard = createWalletGuard({
      gnosis: 100,
      getAccount: () => wallet,
      switchChain: async () => {
        asked++;
        await onSwitch?.(change);
      },
      watchAccount: (tell) => {
        listeners.add(tell);
        return () => listeners.delete(tell);
      },
      answerMs: 30,
    });
    return { ...guard, asked: () => asked, listeners };
  };
  const stop = (message) => ({ message });

  it("asks nothing on Gnosis, and for the switch elsewhere", async () => {
    const there = setUp();
    await there.readyFor(A.toLowerCase());
    assert.equal(there.asked(), 0);
    const away = setUp({
      chainId: 1,
      onSwitch: (change) => change({ chainId: 100 }),
    });
    await away.readyFor(A);
    assert.equal(away.asked(), 1);
    assert.equal(away.listeners.size, 0);
  });

  it("stops when the wallet stays where it is, or doesn't answer the switch", async () => {
    await assert.rejects(
      setUp({ chainId: 1 }).readyFor(A),
      stop(SWITCH_UNABLE),
    );
    await assert.rejects(
      setUp({ chainId: 1, onSwitch: forever }).readyFor(A),
      stop(SWITCH_SILENT),
    );
  });

  it("stops when the wallet doesn't even say which network it is on", async () => {
    const silent = setUp({ connector: { getChainId: forever } });
    await assert.rejects(silent.readyFor(A), stop(WALLET_SILENT));
  });

  it("stops when the wallet is on another account, before and after the switch", async () => {
    const before = setUp({ addresses: [B], chainId: 1 });
    await assert.rejects(before.readyFor(A), AccountChangedError);
    assert.equal(before.asked(), 0);
    const during = setUp({
      chainId: 1,
      onSwitch: (change) => change({ chainId: 100, addresses: [B] }),
    });
    await assert.rejects(during.readyFor(A), (e) => {
      assert.ok(e instanceof AccountChangedError);
      assert.match(e.message, /^Your wallet changed accounts\./);
      assert.equal(e.owner, "0xAAAA…aaaa");
      assert.ok(e.message.includes(e.owner));
      return true;
    });
    // the app still thinks it is on Gnosis, and hears of the new account before the wallet has switched
    const old = { chainId: 100, connector: { getChainId: async () => real } };
    let real = 1;
    const stale = setUp({
      ...old,
      onSwitch: async (change) => {
        change({ addresses: [B] });
        await new Promise((r) => setTimeout(r, 5));
        real = 100;
      },
    });
    await assert.rejects(stale.readyFor(A), AccountChangedError);
    // a wallet that shares both accounts still asks with the right one
    await setUp({ addresses: [B, A] }).readyFor(A);
  });

  it("says so when the wallet dropped out, also while it was asked to switch", async () => {
    const gone = { isConnected: false, addresses: undefined };
    await assert.rejects(setUp(gone).readyFor(A), stop(DISCONNECTED));
    const during = setUp({
      chainId: 1,
      onSwitch: (change) => {
        change(gone);
        return forever();
      },
    });
    await assert.rejects(during.switchToGnosis(), stop(DISCONNECTED));
    await assert.rejects(
      setUp({ connector: {} }).readyFor(A),
      stop(STILL_CONNECTING),
    );
  });
});

it("asks a dropped-out wallet to connect, and leaves a busy button alone", () => {
  const there = { isConnected: true, isElsewhere: false };
  assert.equal(nextStep(there), "go");
  assert.equal(nextStep({ ...there, isElsewhere: true }), "switch");
  assert.equal(nextStep({ ...there, isConnected: false }), "connect");
  assert.equal(
    nextStep({ busy: true, isConnected: false, isElsewhere: false }),
    "go",
  );
});

it("Enter in a dialog's amount can't send what its button refuses", () => {
  const dir = "app/(homepage)/components/ParticipateSection/TradeWallet/";
  const amountInput = readFileSync(
    new URL("components/AmountInput.tsx", src),
    "utf8",
  );
  for (const name of ["Deposit", "Withdraw", "Mint", "Merge"]) {
    const text = readFileSync(
      new URL(`${dir}${name}Interface.tsx`, src),
      "utf8",
    );
    assert.match(text, /type="submit"\s+disabled=\{isBlocked\}/, name);
    assert.match(
      text,
      /onSubmit = \([^)]*\) => \{\s+e\.preventDefault\(\);\s+if \(isBlocked\b/,
      name,
    );
    // the same check for what is shown, the button and Enter, on the amount itself and not on its text: the
    // field writes 1000 as "1,000" after a few seconds
    assert.match(text, /isBlocked =[^;]*check\.isBlocked/, name);
    assert.match(text, /checkAmount\(\{\s+amount,/, name);
    assert.doesNotMatch(text, /FormData/, name);
    assert.match(
      text + (text.includes("<AmountInput") ? amountInput : ""),
      /onBeforeInputCapture=\{refuseMinus\}/,
      name,
    );
  }
  // in the place of the button, while it asks to switch or connect
  assert.match(
    readFileSync(new URL("components/GnosisAction.tsx", src), "utf8"),
    /<button type="submit" disabled hidden \/>/,
  );
});

it("every transaction and signature names the account it was started with", () => {
  let calls = 0;
  for (const f of sources()) {
    const text = readFileSync(new URL(f, src), "utf8");
    for (const [call] of text.matchAll(
      /\b(writeContract|signMessage)\(config, \{\s*\w+[:,]/g,
    )) {
      calls++;
      assert.match(call, /\{\s*account[:,]$/, f);
    }
  }
  assert.equal(calls, 15);
});

describe("the lint rule", () => {
  const eslint = new ESLint({ cwd: fileURLToPath(new URL("../", src)) });
  const caught = async (code, filePath = "src/probe.ts") =>
    (await eslint.lintText(code, { filePath }))[0].messages.filter(
      (m) => m.ruleId === "no-restricted-imports",
    ).length > 0;

  it("stops imports that send or sign without the check", async () => {
    for (const code of [
      'import { writeContract } from "@wagmi/core";',
      'import { writeContract as w } from "@wagmi/core/actions";',
      'import * as core from "@wagmi/core";',
      'export { signMessage } from "@wagmi/core";',
      'import { sendCalls, deployContract } from "@wagmi/core";',
      'import { getConnectorClient } from "@wagmi/core";',
      'import { getWalletClient } from "wagmi/actions";',
      'import { useWriteContract } from "wagmi";',
      'import { useSendTransaction } from "wagmi";',
      'import { useSignMessage } from "wagmi";',
      'import { useSendCalls } from "wagmi/experimental";',
      'import { useWalletClient } from "wagmi";',
      'import { sendTransaction } from "viem/actions";',
      'import { createWalletClient } from "viem";',
      'import { useWriteErc20Approve } from "@/generated";',
      'import { writeErc20 } from "../generated";',
    ])
      assert.ok(await caught(code), code);
  });

  it("leaves reading alone, and the check itself", async () => {
    for (const code of [
      'import { getAccount, readContract, switchChain } from "@wagmi/core";',
      'import { useAccount, useBalance } from "wagmi";',
      'import { signatureToHex, formatUnits } from "viem";',
      'import { useReadSDaiPreviewRedeem } from "@/generated";',
      'import { signMessage, writeContract } from "@/utils/onGnosis";',
    ])
      assert.ok(!(await caught(code)), code);
    assert.ok(
      !(await caught(
        'import { writeContract } from "@wagmi/core";',
        "src/utils/onGnosis.ts",
      )),
    );
  });
});

it("sends and signs through onGnosis only, and reads balances from a named network", () => {
  let senders = 0;
  for (const f of sources()) {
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
