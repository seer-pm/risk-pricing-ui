// What a transaction came to must be said: paid, received and a link when it went through, a plain reason when it
// did not, and the button back either way. The built page runs against a private copy of Gnosis with pretend money:
// nothing is signed with a real key or sent to a live chain.
//
//   yarn build && ANVIL=<path to anvil> yarn dotenv -e .env.local -- node --test e2e/trade-result.test.mjs
//   (PowerShell: $env:ANVIL="..."; yarn dotenv -e .env.local -- node --test e2e/trade-result.test.mjs)
//
// Skipped without ANVIL (foundry). SHOTS=<folder> keeps a screenshot of every state, APP=<folder> is another built
// copy of the app, ONLY=<words in a step's name> runs those steps alone (a regular expression), FORK_RPC another node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import {
  createPublicClient, createWalletClient, encodeAbiParameters, encodePacked, formatUnits, http, keccak256, parseAbi, parseUnits,
} from 'viem';
import { gnosis } from 'viem/chains';
import { TradeExecutorBytecode } from '../src/contracts/abis/TradeExecutorAbi.ts';

const { ANVIL, SHOTS, ONLY, APP = '.' } = process.env;
/** A quick node makes the first mint take a minute instead of many. It can hold a key: it is never printed. */
const FORK_RPC = process.env.FORK_RPC ?? process.env.NEXT_PUBLIC_GNOSIS_RPC ?? 'https://rpc.gnosischain.com';
const SITE = 'https://risk.seer.pm';
const SDAI = '0xaf204776c7245bF4147c2612BF6e5972Ee483701';
const CREATE_CALL = '0xBE202e30F21083619F9e8e62440CDe71903b94C4';
const abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function performCreate2(uint256, bytes, bytes32) returns (address)',
]);
const units = (n) => parseUnits(String(n), 18);

const VIEWS = [
  { name: 'desktop', options: { reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } } },
  { name: 'phone', options: { reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
];

const freePort = () => new Promise((resolve, reject) => {
  const server = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});
const until = async (what, check) => {
  for (let i = 0; i < 240; i++) {
    if (await check().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${what} did not start`);
};

/** The private chain copy, a block every second, with a Trade Wallet that holds 1,000 sDAI */
async function startChain(user) {
  const port = await freePort();
  const anvil = spawn(ANVIL, ['--fork-url', FORK_RPC, '--port', String(port), '--chain-id', '100', '--auto-impersonate', '--no-rate-limit', '--block-time', '1', '--silent'], { stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}`;
  const transport = http(url, { timeout: 180_000, retryCount: 0 });
  const chain = createPublicClient({ chain: gnosis, transport });
  const rpcCall = (method, params = []) => chain.request({ method, params });
  // Another chain copy on this PC must never be taken for this one
  await until('anvil', async () => /anvil/i.test(await rpcCall('web3_clientVersion'))).catch((e) => { anvil.kill(); throw e; });
  const holds = (who, token = SDAI) => chain.readContract({ address: token, abi, functionName: 'balanceOf', args: [who] });
  await rpcCall('anvil_setBalance', [user, `0x${units(500).toString(16)}`]);
  const hash = await createWalletClient({ account: user, chain: gnosis, transport }).writeContract({
    address: CREATE_CALL, abi, functionName: 'performCreate2', gas: 8_000_000n, args: [
      0n,
      `0x${TradeExecutorBytecode.trim().replace(/^0x/, '')}${encodeAbiParameters([{ type: 'address' }], [user]).slice(2)}`,
      keccak256(encodePacked(['string', 'address'], ['TradeExecutorV1', user])),
    ],
  });
  const receipt = await chain.waitForTransactionReceipt({ hash, pollingInterval: 200 });
  assert.equal(receipt.status, 'success');
  const created = await chain.request({ method: 'debug_traceTransaction', params: [hash, { tracer: 'callTracer' }] });
  const tradeWallet = created.calls.find((c) => c.type === 'CREATE2').to;
  for (const who of [user, tradeWallet]) {
    await rpcCall('anvil_dealERC20', [who, SDAI, `0x${units(1000).toString(16)}`]);
    assert.equal(await holds(who), units(1000));
  }
  return { url, rpcCall, holds, tradeWallet, native: (address) => chain.getBalance({ address }), stop: () => anvil.kill() };
}

async function startApp() {
  const port = await freePort();
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', APP, '-p', String(port)], { stdio: 'ignore' });
  const url = `http://localhost:${port}`;
  await until('the app', async () => (await fetch(`${url}/predict`)).ok);
  return { url, stop: () => app.kill() };
}

/** The page with a pretend wallet whose requests, and the page's own reads, go to the chain copy */
async function openPage(browser, kit, chain, app, view, user) {
  const context = await browser.newContext(view.options);
  await kit.blockNetlifyToolbar(context);
  await kit.proxyOrigin(context, SITE, app.url);
  // The site's own data is read from the live site, never written
  await context.route(`${SITE}/api/**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.abort()));
  const ask = async (body) => (await fetch(chain.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const net = { receipts: undefined };
  await context.route('**/*', async (route) => {
    const req = route.request();
    if (req.method() !== 'POST') return route.fallback();
    let body;
    try { body = req.postDataJSON(); } catch { return route.fallback(); }
    const calls = [body].flat();
    if (calls[0]?.jsonrpc !== '2.0') return route.fallback();
    if (net.receipts === 'down' && calls.some((c) => c.method === 'eth_getTransactionReceipt')) return route.abort();
    try { await route.fulfill({ json: await ask(body) }); } catch { /* the page closed */ }
  });

  const sent = [];
  const onChain = async ({ method, params }) => {
    const answer = await ask({ jsonrpc: '2.0', id: 1, method, params });
    if (answer.error) throw kit.rpcError(answer.error.code, answer.error.message);
    return answer.result;
  };
  const steps = { before: undefined, gas: undefined };
  const hooks = Object.fromEntries(['eth_call', 'eth_estimateGas', 'eth_getBalance', 'eth_blockNumber', 'eth_gasPrice',
    'eth_getTransactionCount', 'eth_getTransactionByHash', 'eth_getTransactionReceipt', 'eth_getCode'].map((m) => [m, onChain]));
  hooks.eth_sendTransaction = async ({ params: [tx] }) => {
    await steps.before?.();
    const gas = steps.gas ?? tx.gas;
    const hash = await onChain({ method: 'eth_sendTransaction', params: [{ from: tx.from, to: tx.to, data: tx.data, value: tx.value, ...(gas ? { gas } : {}) }] });
    sent.push(hash);
    return hash;
  };
  const wallet = await kit.installPretendWallet(context, { chainId: 100, accounts: [user], hooks });
  const page = await context.newPage();
  page.setDefaultTimeout(40_000);
  const errors = kit.watchPageErrors(page);
  await page.goto(`${SITE}/predict`, { waitUntil: 'load' });
  const pick = page.locator('w3m-modal').getByText('Pretend Wallet').first();
  for (let i = 0; i < 6 && !(await pick.isVisible()); i++) {
    await page.locator('button:visible', { hasText: /^\s*Connect( wallet| to predict)?\s*$/i }).first().click();
    await pick.waitFor({ timeout: 5000 }).catch(() => {});
  }
  await pick.click();
  await page.waitForFunction(() => !document.querySelector('w3m-modal.open'));
  const dialog = page.locator('[role=dialog]:has(.rl-dialog-body)');
  return {
    context, page, dialog, wallet, sent, net, steps, errors,
    done: dialog.locator('[role=status]', { hasText: /You received|Received in|Added to/ }),
    shot: async (name) => {
      if (!SHOTS) return;
      mkdirSync(SHOTS, { recursive: true });
      await page.waitForTimeout(400); // the sheet slides in
      await page.screenshot({ path: `${SHOTS}/${view.name}-${name}.png` });
    },
  };
}

/** How far `el` stands turned at four moments, and its animation */
const turning = (locator) => locator.evaluate(async (el) => {
  const style = getComputedStyle(el);
  const angles = [];
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 530));
    const [a, b] = style.transform.match(/-?[\d.e-]+/g)?.map(Number) ?? [1, 0];
    angles.push(Math.round((Math.atan2(b, a) * 180) / Math.PI));
  }
  return { count: style.animationIterationCount, angles };
});
const number = (text) => Number(text.replace(/[^0-9.]/g, ''));

for (const view of VIEWS) {
  test(`trades on a ${view.name}`, { skip: !ANVIL && 'ANVIL is not set', timeout: 1_800_000 }, async (t) => {
    const { kit, chromium } = await import('./dev-kit.mjs');
    const user = kit.PRETEND_ADDRESSES[0];
    const [chain, app] = await Promise.all([startChain(user), startApp()]);
    const browser = await chromium.launch({ headless: true });
    let ui;
    const step = (name, run) => t.test(name, { skip: !!ONLY && !new RegExp(ONLY, 'i').test(name) }, async () => {
      ui.sent.length = 0;
      try { await run(); } catch (error) {
        await ui.shot(`FAILED-${name.replace(/\W+/g, '-').slice(0, 60)}`).catch(() => {});
        throw error;
      } finally {
        ui.steps.before = ui.steps.gas = ui.net.receipts = undefined;
        delete ui.wallet.state.hooks.wallet_switchEthereumChain;
        if (ui.wallet.state.chainId !== 100) await ui.wallet.switchChain(100);
        await chain.rpcCall('evm_setIntervalMining', [1]);
        // Whatever a failed step left open; one that is still sending can't be closed yet
        for (let i = 0; i < 240 && (await ui.dialog.count()); i++) {
          await ui.page.keyboard.press('Escape');
          await ui.page.waitForTimeout(500);
        }
      }
    });
    const open = async (button, item) => {
      await ui.page.getByRole('button', { name: button }).first().click();
      if (item) await ui.page.getByRole('option', { name: item }).click();
      await ui.dialog.waitFor();
    };
    /** Types the amount once the balance is there, and presses the dialog's button */
    const order = async (text, label) => {
      await ui.dialog.getByText(/(Available|Balance): [1-9]/).waitFor();
      await ui.dialog.getByRole('spinbutton').first().fill(text);
      await ui.dialog.getByRole('spinbutton').first().press('Tab');
      await ui.dialog.getByRole('button', { name: label, exact: true }).click();
    };
    const row = async (label) => (await ui.done.locator('dl > div', { hasText: label }).locator('dd').innerText()).trim();
    /** The first mint on a fresh chain copy fetches every token from the live chain: minutes, not seconds */
    const finished = async (shot) => {
      const closed = ui.dialog.waitFor({ state: 'detached', timeout: 300_000 }).then(() => true, () => false);
      const isDone = ui.done.waitFor({ timeout: 300_000 }).then(() => false);
      assert.equal(await Promise.race([isDone, closed]), false, 'the dialog closed without a word');
      await ui.page.waitForTimeout(2500); // it used to close by itself
      await ui.shot(shot);
      assert.equal(await ui.done.getByRole('link').last().getAttribute('href'), `https://gnosisscan.io/tx/${ui.sent.at(-1)}`);
      assert.equal(await ui.dialog.locator('.rl-btn-spin').count(), 0);
    };
    const close = async () => {
      await ui.dialog.getByRole('button', { name: 'Done' }).click();
      await ui.dialog.waitFor({ state: 'detached' });
    };
    /** A failure is said in the dialog, in view, and the button is back */
    const failed = async (message, label, shot, { timeout = 40_000, heights = [650, 730, ui.page.viewportSize().height], role = 'alert' } = {}) => {
      const alert = ui.dialog.getByRole(role).filter({ hasText: message });
      await alert.waitFor({ timeout });
      const { width } = ui.page.viewportSize();
      for (const h of heights) {
        await ui.page.setViewportSize({ width, height: h });
        await ui.page.waitForTimeout(300);
        const box = await alert.boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height <= h, `in view at ${h}px: ${JSON.stringify(box)}`);
      }
      await ui.shot(shot);
      assert.equal(await ui.dialog.locator('.st-spin').count(), 0, 'nothing turns any more');
      assert.equal(await ui.done.count(), 0, 'no success is claimed');
      assert.ok(await ui.dialog.getByRole('button', { name: label, exact: true }).isEnabled(), 'one can try again');
      return alert;
    };

    try {
      ui = await openPage(browser, kit, chain, app, view, user);

      await step('deposit: the spinner turns, then what was paid and added', async () => {
        await open('Deposit');
        let answer;
        ui.steps.before = () => new Promise((resolve) => { answer = resolve; });
        const before = await chain.holds(chain.tradeWallet);
        await order('12.5', 'Deposit');
        const asks = ui.dialog.getByRole('status').filter({ hasText: 'Confirm in your wallet' });
        await asks.waitFor();
        assert.match(await asks.innerText(), /It is not sent until you do/);
        assert.ok(new Set((await turning(asks.locator('.st-spin'))).angles).size >= 3);
        assert.equal(await ui.dialog.getByText('Sent.').count(), 0, 'not called sent while the wallet asks');
        const spin = await turning(ui.dialog.locator('.rl-btn-spin'));
        t.diagnostic(`${view.name} spinner: ${JSON.stringify(spin)}`);
        await ui.shot('1-spinner');
        assert.equal(spin.count, 'infinite');
        assert.ok(new Set(spin.angles).size >= 3, `it turns: ${spin.angles}`);
        answer();
        await finished('2-deposited');
        assert.equal(await chain.holds(chain.tradeWallet) - before, units(12.5));
        assert.equal(await row('From your account'), '12.5 sDAI');
        assert.equal(await row('Added to your Trade Wallet'), '12.5 sDAI');
        await close();
      });

      await step('withdraw: what arrived', async () => {
        await open('Withdraw');
        const before = await chain.holds(user);
        await order('3', 'Withdraw');
        await finished('3-withdrawn');
        assert.equal(await chain.holds(user) - before, units(3));
        assert.equal(await row('Received in your account'), '3 sDAI');
        await close();
      });

      await step('mint, then merge: what was given and received', async () => {
        await open('Advanced Options', 'Mint');
        const before = await chain.holds(chain.tradeWallet);
        await order('5', 'Mint');
        await finished('4-minted');
        assert.equal(before - await chain.holds(chain.tradeWallet), units(5));
        assert.equal(await row('You paid'), '5 sDAI');
        await close();
        await open('Advanced Options', 'Merge');
        await order('2', 'Merge');
        await finished('5-merged');
        assert.equal(before - await chain.holds(chain.tradeWallet), units(3));
        assert.equal(await row('You received'), '2 sDAI');
        await close();
      });

      await step('fails: rejected in the wallet', async () => {
        await open('Deposit');
        ui.steps.before = () => { throw kit.rpcError(4001, 'User rejected the request.'); };
        await order('1', 'Deposit');
        const said = await failed('Nothing was sent', 'Try again', '6-rejected', { role: 'status' });
        assert.match(await said.innerText(), /You rejected the request in your wallet\. Your money is still in your account\./);
        assert.equal(await ui.dialog.getByRole('alert').count(), 0, 'a No is not an error');
      });

      await step('fails: the wallet cannot send it', async () => {
        await open('Withdraw');
        ui.steps.before = () => { throw kit.rpcError(-32603, 'Internal JSON-RPC error.'); };
        await order('1', 'Withdraw');
        await failed('Your wallet could not send the transaction.', 'Try again', '7-wallet');
      });

      await step('fails: it reverts on chain, with a link to it', async () => {
        await open('Advanced Options', 'Mint');
        ui.steps.gas = '0x186a0'; // too little: mined and undone, as one that lost a race is
        await order('1', 'Mint');
        const alert = await failed('The transaction failed on Gnosis', 'Try again', '8-reverted');
        assert.equal((await chain.rpcCall('eth_getTransactionReceipt', [ui.sent[0]])).status, '0x0');
        assert.match(await alert.getByRole('link').getAttribute('href'), new RegExp(ui.sent[0]));
      });

      await step('the receipt is slow: it says so, with the link, and then confirms', async () => {
        await open('Deposit');
        ui.steps.before = () => chain.rpcCall('evm_setIntervalMining', [0]);
        await order('1', 'Deposit');
        const waiting = ui.dialog.getByRole('status').filter({ hasText: 'Sent. Waiting for Gnosis to confirm it.' });
        await waiting.waitFor();
        await ui.page.waitForTimeout(20_000);
        assert.match(await waiting.getByRole('link').getAttribute('href'), new RegExp(ui.sent[0]));
        assert.ok(new Set((await turning(ui.dialog.locator('.rl-btn-spin'))).angles).size >= 3);
        await ui.shot('9-slow');
        await chain.rpcCall('evm_setIntervalMining', [1]);
        await finished('9-slow-done');
        await close();
      });

      await step('the network drops after it was sent: it keeps asking, and then confirms', async () => {
        await open('Deposit');
        ui.steps.before = () => { ui.net.receipts = 'down'; };
        await order('1', 'Deposit');
        await ui.dialog.getByText('Sent. Waiting for Gnosis to confirm it.').waitFor();
        await ui.page.waitForTimeout(12_000);
        assert.equal(await ui.dialog.getByRole('alert').count(), 0, 'not called a failure');
        ui.net.receipts = undefined;
        await finished('10-back');
        await close();
      });

      await step('fails: the receipt never comes', async () => {
        await open('Deposit');
        ui.steps.before = () => chain.rpcCall('evm_setIntervalMining', [0]);
        await order('1', 'Deposit');
        const alert = await failed('Sent, but not confirmed yet', 'Deposit', '11-no-receipt', { timeout: 120_000, role: 'status' });
        assert.match(await alert.getByRole('link').getAttribute('href'), new RegExp(ui.sent[0]));
      });

      await step('a reload while it is on its way: the page says what became of it, and sends nothing', async () => {
        const last = ui.page.locator('.rl-sent');
        const kept = () => ui.page.evaluate(() => localStorage.getItem('riskline:sent'));
        await chain.rpcCall('evm_setIntervalMining', [1]);
        await open('Deposit');
        ui.steps.before = () => chain.rpcCall('evm_setIntervalMining', [0]);
        await order('1', 'Deposit');
        await ui.dialog.getByText('Sent. Waiting for Gnosis to confirm it.').waitFor();
        await ui.page.waitForTimeout(6000); // nothing is in a block any more
        const second = await ui.context.newPage();
        await second.goto(`${SITE}/predict`, { waitUntil: 'load' });
        const there = second.locator('.rl-sent');
        await there.getByText('Your last transaction is on its way').waitFor({ timeout: 40_000 });
        await ui.page.reload({ waitUntil: 'load' });
        await last.getByText('Your last transaction is on its way').waitFor();
        assert.match(await last.getByRole('link').getAttribute('href'), new RegExp(ui.sent[0]));
        await ui.shot('16-reload');
        await chain.rpcCall('evm_setIntervalMining', [1]);
        await last.getByText('Your last transaction went through').waitFor();
        await ui.shot('17-reload-done');
        assert.equal(await kept(), null, 'forgotten once it is known');
        // The prediction can go on in another tab: this page can't know
        await there.getByText('Your last transaction went through').waitFor({ timeout: 40_000 });
        for (const said of [last, there]) {
          assert.doesNotMatch(await said.innerText(), /were not sent/);
          assert.match(await said.innerText(), /does not know if the steps after it were sent.*open in another tab, look there/);
        }
        await second.close();
        assert.deepEqual(await last.getByRole('button').allInnerTexts(), ['Close']);
        await last.getByRole('button', { name: 'Close' }).click();
        assert.equal(await last.count(), 0);
        assert.equal(ui.sent.length, 1, 'nothing was sent again');
        await ui.page.getByRole('button', { name: 'Deposit' }).first().waitFor();
      });

      await step('fails: the wallet is on another network, and stays there', async () => {
        await open('Deposit');
        await ui.dialog.getByText(/Available: [1-9]/).waitFor();
        ui.wallet.state.hooks.wallet_switchEthereumChain = kit.WALLET.reject;
        await ui.wallet.switchChain(8453);
        await ui.dialog.getByRole('button', { name: 'Switch to Gnosis' }).click();
        await ui.dialog.getByText('Your wallet is still on another network.').waitFor();
        await ui.shot('12-network');
        assert.equal(ui.sent.length, 0);
      });

      /** Moves the first asset's estimate and opens the Predict popup */
      const openPredict = async () => {
        const expand = ui.page.getByRole('button', { name: 'Expand all' });
        const slider = ui.page.locator('.rl-pred-est input[type=range]').nth(1);
        // A press just after a network switch is ignored on purpose, hence the second try
        for (let i = 0; i < 3 && !(await slider.count()); i++) {
          await expand.click();
          await slider.waitFor({ state: 'attached', timeout: 3000 }).catch(() => {});
        }
        await slider.scrollIntoViewIfNeeded();
        await slider.focus();
        for (let i = 0; i < 100; i++) await ui.page.keyboard.press('ArrowRight'); // more than the pools' fee
        await ui.page.getByRole('button', { name: /^Predict/ }).first().click();
        await ui.dialog.waitFor();
        await ui.page.waitForTimeout(10_000); // the price index answers only so many questions at once
      };

      /** What the popup says once the prediction stopped */
      const stops = async () => {
        // The price index is the live one and answers only so many questions: then the popup asks to wait and try again
        const busy = ui.dialog.getByRole('alert').filter({ hasText: 'Please wait 10 seconds' });
        const stopped = ui.dialog.locator('.st-box.is-stopped, .st-box.is-failed');
        for (let i = 0; i < 4; i++) {
          await stopped.first().waitFor({ timeout: 300_000 });
          if (!(await busy.count())) break;
          await ui.page.waitForTimeout(15_000);
          await ui.dialog.getByRole('button', { name: 'Try again', exact: true }).click();
          await busy.waitFor({ state: 'detached' });
        }
        return stopped;
      };

      await step('fails: a No after the Trade Wallet was made: it says that it was, and what it cost', async () => {
        const main = ui;
        const fresh = kit.PRETEND_ADDRESSES[1];
        await chain.rpcCall('anvil_setBalance', [fresh, `0x${units(5).toString(16)}`]);
        await chain.rpcCall('anvil_dealERC20', [fresh, SDAI, `0x${units(100).toString(16)}`]);
        ui = await openPage(browser, kit, chain, app, view, fresh);
        try {
          await openPredict();
          ui.steps.before = () => { if (ui.sent.length) throw kit.rpcError(4001, 'User rejected the request.'); };
          await order('10', 'Predict');
          const text = await (await stops()).innerText();
          await ui.shot('13-wallet-made');
          assert.equal(ui.sent.length, 1, 'the Trade Wallet, and nothing after it');
          assert.match(text, /^Your prediction was not made/);
          assert.match(text, /Your Trade Wallet was created, and its network fee is paid\. No deposit was made\./);
          assert.doesNotMatch(text, /Nothing was sent|No money was moved/);
          const first = await ui.dialog.locator('li').filter({ hasText: 'Trade Wallet' }).first().innerText();
          assert.match(first, /0x/, `step 1 stays done: ${first}`);
          assert.equal(await chain.holds(fresh), units(100), 'the sDAI is where it was');
        } catch (error) {
          await ui.shot('FAILED-wallet-made').catch(() => {});
          throw error;
        } finally {
          await ui.context.close();
          ui = main;
        }
      });

      await step('fails: a prediction rejected in the wallet', async () => {
        await openPredict();
        ui.steps.before = () => { throw kit.rpcError(4001, 'User rejected the request.'); };
        // The popup scrolls to the message as it appears, so the window is small from the start
        const { width, height } = ui.page.viewportSize();
        await ui.page.setViewportSize({ width, height: 650 });
        await order('10', 'Predict');
        const stopped = await stops();
        await failed('You rejected the request in your wallet.', 'Try again', '13-predict-rejected', { timeout: 300_000, heights: [650], role: 'status' });
        const foot = await ui.dialog.locator('.rl-dialog-foot').boundingBox();
        const said = await stopped.boundingBox();
        assert.ok(said.y + said.height <= foot.y + 1, 'above the buttons');
        await ui.page.setViewportSize({ width, height });
        await ui.page.waitForTimeout(11_000); // it used to vanish after 10 seconds
        assert.ok(await stopped.isVisible());
      });

      await step('predict: what was paid and received, and it stays', async () => {
        await openPredict();
        let answer;
        ui.steps.before = () => new Promise((resolve) => { answer = resolve; });
        const before = await chain.holds(chain.tradeWallet);
        await order('10', 'Predict');
        for (let i = 0; i < 600 && !answer; i++) await ui.page.waitForTimeout(500);
        const asks = ui.dialog.getByRole('status').filter({ hasText: 'Confirm in your wallet' });
        assert.match(await asks.innerText(), /Step (\d) of \1/); // the last one
        for (const what of ['.rl-btn-spin', '.st-box .st-spin']) {
          const spin = await turning(ui.dialog.locator(what).first());
          assert.ok(new Set(spin.angles).size >= 3, `${what} turns: ${JSON.stringify(spin)}`);
        }
        await ui.shot('14-predicting');
        ui.steps.before = undefined;
        answer();
        await finished('15-predicted');
        const paid = Number(formatUnits(before - await chain.holds(chain.tradeWallet), 18));
        assert.ok(paid > 0);
        assert.ok(Math.abs(number((await row('You paid')).split(' ')[0]) - paid) < 0.01, `${await row('You paid')} for ${paid}`);
        assert.match(await row('You received'), /^[\d.,<]+ \S+/);
        await close();
      });

      ui.errors.check();
    } finally {
      await browser.close();
      chain.stop();
      app.stop();
    }
  });
}
