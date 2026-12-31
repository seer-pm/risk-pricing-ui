// Predict waits until everything its amount is worked out from is read: the balances and, with xDAI, the rate.
// What is not read counts as 0 in that sum, so the wallet was once asked for 100 sDAI where 20 were missing, and
// for a deposit of 0 xDAI. Each case ends with what the wallet is asked to send.
// Headless, with a pretend wallet that refuses every request: nothing is signed or sent.
//
//   node --test e2e/predict-reads.test.mjs                               (against https://risk.seer.pm)
//   SITE=https://deploy-preview-<n>--<site>.netlify.app node --test e2e/predict-reads.test.mjs
//   TARGET=http://localhost:3000 node --test e2e/predict-reads.test.mjs  (a local build, with the live board)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { kit, chromium } from './dev-kit.mjs';

const SITE = process.env.SITE ?? 'https://risk.seer.pm';
const { TARGET } = process.env;
const WIDTH = Number(process.env.WIDTH ?? 1440);
const E = 10n ** 18n;
const SDAI = '0xaf204776c7245bf4147c2612bf6e5972ee483701';
const TRANSFER = '0xa9059cbb';
const DEPOSIT_XDAI = '0xf716a92b';
const RATES = ['ef8b30f7', '4cdad506']; // previewDeposit, previewRedeem
const ACCOUNT = kit.PRETEND_ADDRESSES[0].toLowerCase();

let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });

/**
 * The Predict window, with one asset moved. 150 sDAI and 150 xDAI are in the account, 80 sDAI in the Trade Wallet.
 * `reads.mode` is what happens to the reads that `reads.of` picks: 'refuse', 'silent', a number of ms, or nothing.
 */
async function openPredict({ of, mode, outcomeTokens = 0n, inTradeWallet = 80n * E }) {
  const phone = WIDTH < 700;
  const context = await browser.newContext({ viewport: { width: WIDTH, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone });
  await kit.blockNetlifyToolbar(context);
  if (TARGET) {
    await kit.proxyOrigin(context, SITE, TARGET);
    const board = await (await fetch(`${SITE}/api/board`)).text();
    await context.route(`${SITE}/api/board**`, (route) => route.fulfill({ contentType: 'application/json', body: board }));
  }
  const wallet = await kit.installPretendWallet(context, {
    chainId: 100, anyCode: '0x6001', refuseSigning: true, anyTokenBalance: outcomeTokens,
    balances: { 100: { native: 150n * E, tokens: { [SDAI]: { [ACCOUNT]: 150n * E } } } },
  });
  const asked = [];
  wallet.state.hooks.eth_sendTransaction = (request) => { asked.push([request?.params ?? request].flat(2).find((x) => x?.to)); return kit.WALLET.reject; };
  // A node that answers with an error page, or a page that closes meanwhile, is a failed read: not a failed test
  const failing = { route: (url, answer) => context.route(url, (route) => answer(route).catch(() => route.abort('failed').catch(() => {}))) };
  await kit.answerRpcRequests(failing, wallet.chain, { passthrough: true, chainForUrl: () => 100 });

  const reads = { of, mode, hit: 0, tradeWallet: undefined };
  const isPicked = (call) => {
    const text = JSON.stringify(call.params ?? '').toLowerCase();
    if (reads.of === 'rate') return RATES.some((selector) => text.includes(selector));
    return text.includes(SDAI.slice(2)) && !!reads.tradeWallet && text.includes(`70a08231${'0'.repeat(24)}${reads.tradeWallet}`);
  };
  await context.route('**/*', async (route) => {
    const body = route.request().method() === 'POST' ? (route.request().postData() ?? '') : '';
    if (!body.includes('"jsonrpc"')) return route.fallback();
    const list = [JSON.parse(body)].flat();
    for (const call of list) {
      const text = JSON.stringify(call.params ?? '').toLowerCase();
      if (!text.includes(SDAI.slice(2))) continue;
      const holder = [...text.matchAll(/70a082310{24}([0-9a-f]{40})/g)].map((m) => m[1]).find((x) => x !== ACCOUNT.slice(2));
      if (holder && !reads.tradeWallet) {
        reads.tradeWallet = holder;
        wallet.setBalances(100, { tokens: { [SDAI]: { [ACCOUNT]: 150n * E, [`0x${holder}`]: inTradeWallet } } });
      }
    }
    if (!reads.mode || !list.some(isPicked)) return route.fallback();
    reads.hit++;
    if (reads.mode === 'silent') return undefined;
    if (typeof reads.mode === 'number') {
      await new Promise((resolve) => { setTimeout(resolve, reads.mode); });
      return route.fallback();
    }
    // Only the picked reads are refused: the others of the same request get their answer
    const others = list.filter((call) => !isPicked(call));
    const answers = others.length ? [await wallet.chain.respond(others, 100)].flat() : [];
    const out = list.map((call) => answers.find((a) => a.id === call.id && !isPicked(call)) ?? { jsonrpc: '2.0', id: call.id, error: { code: -32000, message: 'refused by the test' } });
    return route.fulfill({ json: body.trimStart().startsWith('[') ? out : out[0] });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  await page.goto(`${SITE}/predict`, { waitUntil: 'domcontentloaded' });
  const pick = page.locator('w3m-modal').getByText('Pretend Wallet').first();
  for (let i = 0; i < 6 && !(await pick.isVisible()); i++) {
    await page.locator('button:visible', { hasText: /^\s*Connect( wallet| to predict)?\s*$/i }).first().click().catch(() => {});
    await pick.waitFor({ timeout: 5000 }).catch(() => {});
  }
  await pick.click();
  await page.waitForFunction(() => !document.querySelector('w3m-modal.open'));
  await page.getByRole('button', { name: 'Expand all' }).click();
  const slider = page.locator('.rl-pred-est input[type=range]').nth(1);
  await slider.waitFor({ state: 'attached' });
  await slider.focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: /^Predict/ }).first().click();
  const dialog = page.locator('[role=dialog]:has(.rl-dialog-body)');
  await dialog.waitFor();
  const button = dialog.getByRole('button', { name: /^(Predict|Try again)$/ }).last();
  return {
    context, page, dialog, button, reads, asked,
    tryAgain: dialog.locator('.st-unread button'),
    enter: async (amount, token) => {
      if (token === 'xDAI') {
        await dialog.getByRole('button', { name: /sDAI/ }).first().click();
        await page.getByRole('option', { name: 'xDAI' }).click();
      }
      const box = dialog.getByRole('spinbutton').first();
      await box.fill(amount);
      await box.press('Tab');
    },
    /** Presses Predict; what the wallet is asked to send first */
    predict: async () => {
      // The price index is the live one and answers only so many questions: then the window asks to wait and try again
      const busy = dialog.locator('.st-box').filter({ hasText: 'Please wait 10 seconds' });
      for (let press = 0; press < 3 && !asked.length; press++) {
        if (press) await page.waitForTimeout(12_000);
        await button.click();
        await busy.waitFor({ state: 'detached' });
        for (let i = 0; i < 100 && !asked.length && !(await busy.count()); i++) await page.waitForTimeout(300);
        if (!(await busy.count())) break;
      }
      assert.ok(asked.length, `the wallet was asked for nothing; the window says: ${(await dialog.locator('.st-box').allInnerTexts()).join(' | ')}`);
      return asked[0];
    },
    shot: (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}-${WIDTH}.png` }),
  };
}

const isOn = async (ui, ms = 30_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await ui.page.waitForTimeout(100)) if (await ui.button.isEnabled()) return true;
  return false;
};
/** Off at every look for `ms` */
const staysOff = async (ui, ms) => {
  for (const end = Date.now() + ms; Date.now() < end; await ui.page.waitForTimeout(100)) {
    assert.ok(await ui.button.isDisabled(), `Predict could be pressed before everything was read; the window says: ${(await ui.dialog.innerText()).replace(/\s+/g, ' ').slice(-220)}`);
  }
};
/** A sum made with a 0 for what is not read must not be on the page either */
const saysNoSum = async (ui) => {
  const text = (await ui.dialog.innerText()).replace(/\s+/g, ' ');
  assert.doesNotMatch(text, /Total:|\(Your Wallet\)|[\d.]+ sDAI to your Trade Wallet/);
};
const isTwentyToTheTradeWallet = (tx, ui) => {
  assert.equal(tx.to.toLowerCase(), SDAI);
  assert.equal(tx.data.slice(0, 10), TRANSFER);
  assert.equal(tx.data.slice(34, 74).toLowerCase(), ui.reads.tradeWallet);
  assert.equal(BigInt(`0x${tx.data.slice(74, 138)}`), 20n * E, 'only what the Trade Wallet lacks');
};
const run = (name, options, steps) => test(name, { timeout: 110_000 }, async () => {
  const ui = await openPredict(options);
  try { await steps(ui); } catch (e) { await ui.shot(`FAILED-${name.replace(/\W+/g, '-').slice(0, 50)}`); throw e; } finally { await Promise.race([ui.context.close(), new Promise((r) => { setTimeout(r, 3000); })]); }
});

run("the Trade Wallet's sDAI is refused: Predict is off, and after Try again asks for 20 of 100 sDAI", { of: 'sDAI', mode: 'refuse' }, async (ui) => {
  await ui.enter('100');
  await staysOff(ui, 3000);
  await ui.dialog.getByText('Could not read your balance.').waitFor();
  await staysOff(ui, 1500);
  await saysNoSum(ui);
  assert.ok(ui.reads.hit > 0, 'the read was really refused');
  await ui.shot('sdai-refused');
  ui.reads.mode = undefined;
  await ui.tryAgain.click();
  assert.ok(await isOn(ui), 'Predict comes on once the balance is read');
  await ui.dialog.getByText('20 sDAI to your Trade Wallet').waitFor();
  isTwentyToTheTradeWallet(await ui.predict(), ui);
});

run('the xDAI rate is refused: Predict is off, and after Try again the deposit is not 0', { of: 'rate', mode: 'refuse' }, async (ui) => {
  await ui.enter('120', 'xDAI');
  await ui.dialog.getByText(/Could not read (your balance|the xDAI rate)\./).waitFor();
  await staysOff(ui, 3000);
  assert.equal(await ui.dialog.getByText('Converting…').count(), 0, 'nothing is converting any more');
  await ui.shot('rate-refused');
  ui.reads.mode = undefined;
  await ui.tryAgain.click();
  assert.ok(await isOn(ui), 'Predict comes on once the rate is read');
  const tx = await ui.predict();
  assert.equal(tx.data.slice(0, 10), DEPOSIT_XDAI);
  const value = Number(BigInt(tx.value ?? 0)) / 1e18;
  assert.ok(value > 0 && value < 40, `120 xDAI less the 80 sDAI already there, not ${value}`);
});

for (const [name, of, amount, token] of [["the Trade Wallet's sDAI", 'sDAI', '100', 'sDAI'], ['the xDAI rate', 'rate', '120', 'xDAI']]) {
  run(`${name} is slow: Predict comes on by itself when it is there`, { of, mode: 4000 }, async (ui) => {
    await ui.enter(amount, token);
    await staysOff(ui, 1500);
    await ui.shot(`${of}-slow`);
    assert.ok(await isOn(ui), 'Predict comes on by itself');
    const tx = await ui.predict();
    if (of === 'sDAI') isTwentyToTheTradeWallet(tx, ui);
    else assert.ok(BigInt(tx.value ?? 0) > 0n, 'not a deposit of 0');
  });

  run(`${name} never answers: Predict stays off, and the window says that it still reads`, { of, mode: 'silent', inTradeWallet: of === 'rate' ? 0n : undefined }, async (ui) => {
    await ui.enter(amount, token);
    await staysOff(ui, 9500);
    await ui.dialog.getByText(`Still reading ${of === 'rate' ? 'the xDAI rate' : 'your balance'}. Reload the page if this stays.`).waitFor();
    if (of === 'sDAI') await saysNoSum(ui);
    assert.ok(ui.reads.hit > 0, 'the read was really held back');
    await ui.shot(`${of}-silent`);
    assert.deepEqual(ui.asked, []);
  });
}

run('changing a prediction without adding money needs no balance: Predict is on, and no deposit is asked', { of: 'sDAI', mode: 'refuse', outcomeTokens: 10n * E }, async (ui) => {
  await ui.dialog.getByText('Could not read your balance.').waitFor();
  assert.ok(await isOn(ui, 1000), 'Predict is on without an amount');
  await ui.shot('no-money');
  // The prediction itself reads the balance again before it trades
  ui.reads.mode = undefined;
  const tx = await ui.predict();
  assert.equal(tx.to.toLowerCase().slice(2), ui.reads.tradeWallet, 'the trade itself, by the Trade Wallet');
  assert.notEqual(tx.data.slice(0, 10), TRANSFER);
});
