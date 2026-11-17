import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch {
  const cache = join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
  for (const directory of await readdir(cache)) {
    try { playwright = createRequire(join(cache, directory, 'package.json'))('playwright'); break; } catch {}
  }
}
assert(playwright, 'Install Playwright before running the headless check.');
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
  name: 'practice-wager-fixture', configureServer(vite) { vite.middlewares.use('/__practice-wagers.html', (_request, response) => {
    response.setHeader('Content-Type', 'text/html');
    response.end('<html><div id="root"></div><script type="module" src="/scripts/fixtures/practice-wagers.tsx"></script></html>');
  }); },
}] });
await server.listen();
const browser = await playwright.chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [], checks = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(`${server.resolvedUrls.local[0]}__practice-wagers.html`);
  await page.getByRole('combobox', { name: 'Your seat', exact: true }).selectOption({ value: '3' });
  await page.getByRole('button', { name: 'Take my seat', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Raise-to amount', exact: true });
  await input.fill('2.51');
  assert.match(await page.getByRole('alert').innerText(), /fraction of a chip/);
  assert.equal(await input.inputValue(), '2.51');
  assert(await page.getByRole('button', { name: 'Bet / raise', exact: true }).isDisabled());
  await page.getByRole('button', { name: /Use suggested legal amount/ }).click();
  assert.equal(await input.inputValue(), '2.52');
  assert.match(await page.locator('.practice-wager-preview').innerText(), /126 chips/);
  checks.push('fractional manual chips rejected without rounding; explicit suggestion shows exact consequences');
  await page.getByRole('button', { name: /^Half pot/ }).click();
  assert.match(await page.locator('.practice-wager-preview').innerText(), /Additional payment/);
  await input.fill('2.5');
  assert.match(await page.locator('.practice-wager-preview').innerText(), /125 chips/);
  await page.getByRole('button', { name: 'Bet / raise', exact: true }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.locator('.practice-log summary').click();
  assert.match(await page.locator('.practice-log').innerText(), /2\.5 BB/);
  await page.getByRole('combobox', { name: 'Amount unit', exact: true }).selectOption('chips');
  assert.match(await page.locator('.practice-log').innerText(), /125 chips/);
  checks.push('legal BB wager is recorded and history follows explicit chip/BB units');
  await page.getByRole('button', { name: 'Change language', exact: true }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.match(await page.locator('.practice-log').innerText(), /125 筹码/);
  checks.push('Chinese mobile reflows with explicit units and reduced motion');
  await page.goto(`${server.resolvedUrls.local[0]}__practice-wagers.html?history=1`);
  // Reload initializes the locale from the isolated profile's persisted choice.
  await page.getByRole('combobox', { name: '回看决策', exact: true }).selectOption({ value: '1' });
  const review = page.locator('.practice-decision-review');
  assert.match(await review.innerText(), /加注到 2 BB/);
  assert.doesNotMatch(await review.innerText(), /下注 2 BB/);
  await page.getByRole('combobox', { name: '金额单位', exact: true }).selectOption('chips');
  assert.match(await review.innerText(), /加注到 100 筹码/);
  checks.push('historical preflop policy uses its original outstanding bet after a checked-through river');
  assert.deepEqual(errors, []);
  await mkdir('output/fresh-user-repairs/ticket10', { recursive: true });
  await writeFile('output/fresh-user-repairs/ticket10/headless.json', JSON.stringify({ checks, errors }, null, 2));
  console.log(JSON.stringify({ checks, errors }));
} catch (error) {
  await mkdir('output/fresh-user-repairs/ticket10', { recursive: true });
  await writeFile('output/fresh-user-repairs/ticket10/failure.json', JSON.stringify({ errors, message: String(error), body: await page.locator('body').innerText() }, null, 2));
  console.error(JSON.stringify({ errors, body: (await page.locator('body').innerText()).slice(-3500) }));
  throw error;
} finally { await browser.close(); await server.close(); }
