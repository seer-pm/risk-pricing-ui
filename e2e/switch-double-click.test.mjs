// A double click (130 ms apart) on "Switch to Gnosis" must not press what takes its place (PR #12).
// Read-only, headless: a pretend wallet that switches at once and refuses every signature and
// transaction; balances and the trade wallet's code are answered locally, every other chain read
// goes to the real RPC. Nothing is signed or sent.
//
//   yarn test:browser                   (against https://risk.seer.pm)
//   SITE=https://deploy-preview-13--<site>.netlify.app yarn test:browser
//
// Ported from the PR #12 check script to the shared test kit (dev-kit); see e2e/dev-kit.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { kit, chromium } from './dev-kit.mjs';

const SITE = process.env.SITE ?? 'https://risk.seer.pm';
let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });

async function openConnected({ lowercase = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await kit.blockNetlifyToolbar(context);
  // Starts on Base, so the app asks to switch to Gnosis.
  const wallet = await kit.installPretendWallet(context, {
    chainId: 8453, lowercase, refuseSigning: true,
    anyCode: '0x6001', // the trade wallet exists
    anyNative: 5n * 10n ** 18n,
    anyTokenBalance: 1000n * 10n ** 18n,
  });
  await kit.answerRpcRequests(context, wallet.chain, { passthrough: true });
  await kit.recordPresses(context);
  // When the wallet switched, in the page's own clock.
  await context.addInitScript(() => {
    window.ethereum?.on('chainChanged', () => { window.__switchedAt = performance.now(); });
  });
  const page = await context.newPage();
  const errors = kit.watchPageErrors(page);
  await page.goto(SITE, { waitUntil: 'load' });
  // A click before the app is ready opens nothing: press Connect until the wallet list shows.
  const pick = page.locator('w3m-modal').getByText('Pretend Wallet').first();
  for (let i = 0; i < 6 && !(await pick.isVisible()); i++) {
    await page.locator('button:visible', { hasText: /^\s*Connect( wallet| to predict)?\s*$/i }).first().click({ timeout: 30_000 });
    await pick.waitFor({ timeout: 5000 }).catch(() => {});
  }
  await pick.click({ timeout: 10_000 });
  await page.waitForFunction(() => window.ethereum && window.ethereum.request({ method: 'eth_accounts' }).then((a) => a.length > 0), null, { timeout: 15_000 });
  return { context, page, wallet, errors };
}

/** Double click on the switch `gapMs` apart; returns what reached the page after the switch. */
async function doubleClickSwitch(page, wallet, sw, gapMs) {
  await sw.waitFor({ timeout: 20_000 });
  await sw.scrollIntoViewIfNeeded();
  await kit.clearPresses(page);
  await page.evaluate(() => { window.__switchedAt = undefined; });
  const before = wallet.requests().length;
  const r = await kit.doubleClickAt(page, sw, { gapMs });
  await page.waitForTimeout(1500);
  const at = await page.evaluate(() => window.__switchedAt);
  const presses = (await kit.readPresses(page)).filter((p) => at !== undefined && p.t > at);
  const asked = wallet.requests().slice(before).map((q) => q.method)
    .filter((m) => !['wallet_switchEthereumChain', 'eth_chainId', 'eth_accounts', 'eth_blockNumber', 'eth_call', 'eth_getBalance', 'eth_getCode'].includes(m));
  return { ...r, switched: at !== undefined, presses, asked };
}

const emailSwitch = async (page) => {
  await page.evaluate(() => window.dispatchEvent(new Event('riskline:email')));
  return page.locator('button:visible', { hasText: 'Switch to Gnosis' }).first();
};

for (const lowercase of [false, true]) {
  test(`email dialog: a second click 130 ms after "Switch to Gnosis" presses nothing (${lowercase ? 'lowercase' : 'checksum'} address)`, async () => {
    const { context, page, wallet, errors } = await openConnected({ lowercase });
    try {
      const r = await doubleClickSwitch(page, wallet, await emailSwitch(page), kit.DOUBLE_CLICK_GAP_MS);
      assert.ok(r.switched, 'the wallet switched network');
      assert.ok(r.first?.isButton && !r.first.disabled, `the switch was an enabled button: ${JSON.stringify(r.first)}`);
      assert.deepEqual(r.presses, [], `after the switch, under the pointer: "${r.second?.text}"`);
      assert.deepEqual(r.asked, [], 'the wallet was asked for nothing after the switch');
      errors.check();
    } finally { await context.close(); }
  });
}

// Control: the same check must see a press that comes late enough to be meant (700 ms), or it proves nothing.
test('email dialog: a second click 700 ms later does reach the page (control)', async () => {
  const { context, page, wallet } = await openConnected();
  try {
    const r = await doubleClickSwitch(page, wallet, await emailSwitch(page), 700);
    assert.ok(r.switched, 'the wallet switched network');
    assert.ok(r.presses.length > 0, `a 700 ms press should reach the page; under the pointer: "${r.second?.text}"`);
  } finally { await context.close(); }
});
